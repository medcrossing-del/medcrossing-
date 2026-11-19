"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faCalendarCheck,
  faCheckCircle,
  faClock,
  faEye,
  faInfoCircle,
  faSearch,
  faStethoscope,
  faTimes,
} from "@fortawesome/free-solid-svg-icons";
import {
  CONSULTATION_BUCKET,
  CONSULTATION_BUCKET_LABELS,
  filterByDateRange,
  getConsultationBucket,
  getMeetingOutcomeLabel,
  groupConsultationsByDoctor,
  summarizeConsultations,
} from "../../lib/consultationStats";
import "../../sass/pages/_admin-consultations.scss";

const PAGE_SIZE = 25;

const StatusBadge = ({ record }) => {
  const bucket = getConsultationBucket(record);
  return (
    <span className={`consult-badge consult-badge-${bucket}`}>
      {CONSULTATION_BUCKET_LABELS[bucket]}
    </span>
  );
};

const DateRangeFilter = ({ from, to, onChange }) => (
  <div className="consult-date-range">
    <label>
      <span>From</span>
      <input
        type="date"
        value={from}
        max={to || undefined}
        onChange={(event) => onChange({ from: event.target.value, to })}
      />
    </label>
    <label>
      <span>To</span>
      <input
        type="date"
        value={to}
        min={from || undefined}
        onChange={(event) => onChange({ from, to: event.target.value })}
      />
    </label>
    {(from || to) && (
      <button type="button" className="consult-clear" onClick={() => onChange({ from: "", to: "" })}>
        <FontAwesomeIcon icon={faTimes} aria-hidden="true" /> Clear dates
      </button>
    )}
  </div>
);

export default function AdminConsultations() {
  const [data, setData] = useState({ doctors: [], consultations: [], duplicatesIgnored: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDoctorKey, setSelectedDoctorKey] = useState(null);

  const [doctorSearch, setDoctorSearch] = useState("");
  const [range, setRange] = useState({ from: "", to: "" });
  const [patientSearch, setPatientSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/consultations", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (response.status === 401) {
        throw new Error("Your admin session has expired. Please sign in again.");
      }
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load consultations.");
      }
      setData({
        doctors: result.doctors || [],
        consultations: result.consultations || [],
        duplicatesIgnored: result.duplicatesIgnored || 0,
      });
    } catch (loadError) {
      console.error("Error loading consultations:", loadError);
      setError(loadError.message || "Unable to load consultations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // The date range narrows the records first, so every count below is derived
  // from the same filtered list.
  const rangedConsultations = useMemo(
    () => filterByDateRange(data.consultations, range.from, range.to),
    [data.consultations, range],
  );
  const byDoctor = useMemo(() => groupConsultationsByDoctor(rangedConsultations), [rangedConsultations]);
  const overall = useMemo(() => summarizeConsultations(rangedConsultations), [rangedConsultations]);

  const doctorRows = useMemo(() => {
    const term = doctorSearch.trim().toLowerCase();
    return data.doctors
      .filter((doctor) => !term || doctor.name.toLowerCase().includes(term))
      .map((doctor) => ({ doctor, summary: summarizeConsultations(byDoctor.get(doctor.key) || []) }));
  }, [data.doctors, byDoctor, doctorSearch]);

  const selectedDoctor = data.doctors.find((doctor) => doctor.key === selectedDoctorKey) || null;
  const doctorRecords = useMemo(
    () => (selectedDoctor ? byDoctor.get(selectedDoctor.key) || [] : []),
    [selectedDoctor, byDoctor],
  );
  const doctorSummary = useMemo(() => summarizeConsultations(doctorRecords), [doctorRecords]);

  const filteredRecords = useMemo(() => {
    const term = patientSearch.trim().toLowerCase();
    return doctorRecords.filter((record) => {
      if (term && !record.patientName.toLowerCase().includes(term)) return false;
      if (statusFilter !== "all" && getConsultationBucket(record) !== statusFilter) return false;
      return true;
    });
  }, [doctorRecords, patientSearch, statusFilter]);

  const openDoctor = (doctorKey) => {
    setSelectedDoctorKey(doctorKey);
    setPatientSearch("");
    setStatusFilter("all");
    setVisibleCount(PAGE_SIZE);
  };

  const dateFilterActive = Boolean(range.from || range.to);

  if (selectedDoctor) {
    return (
      <div className="doctors-section admin-consultations">
        <div className="consult-header">
          <button type="button" className="consult-back" onClick={() => setSelectedDoctorKey(null)}>
            <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" /> All doctors
          </button>
          <div className="consult-heading">
            <h2>
              {selectedDoctor.name}
              {selectedDoctor.isVip && <span className="consult-vip">VIP</span>}
            </h2>
            {selectedDoctor.specialization && <p>{selectedDoctor.specialization}</p>}
          </div>
          <div className="consult-total-pill" aria-live="polite">
            <strong>{doctorSummary.total}</strong>
            <span>Total consultations{dateFilterActive ? " in range" : ""}</span>
          </div>
        </div>

        <div className="consult-mini-stats">
          <span><b>{doctorSummary.successful}</b> Successful (paid)</span>
          <span><b>{doctorSummary.pending}</b> Pending</span>
          <span><b>{doctorSummary.cancelled}</b> Cancelled</span>
        </div>

        <div className="consult-filters">
          <div className="consult-search">
            <FontAwesomeIcon icon={faSearch} aria-hidden="true" />
            <input
              type="search"
              value={patientSearch}
              onChange={(event) => {
                setPatientSearch(event.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Search by patient name..."
              aria-label="Search consultations by patient name"
            />
          </div>
          <label className="consult-select">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              <option value="all">All statuses</option>
              <option value={CONSULTATION_BUCKET.SUCCESSFUL}>Successful</option>
              <option value={CONSULTATION_BUCKET.PENDING}>Pending</option>
              <option value={CONSULTATION_BUCKET.CANCELLED}>Cancelled</option>
            </select>
          </label>
          <DateRangeFilter
            from={range.from}
            to={range.to}
            onChange={(next) => {
              setRange(next);
              setVisibleCount(PAGE_SIZE);
            }}
          />
        </div>

        {filteredRecords.length === 0 ? (
          <div className="doctors-empty">
            <div className="empty-icon"><FontAwesomeIcon icon={faCalendarCheck} /></div>
            <h5 className="empty-title">
              {doctorRecords.length === 0 ? "No consultations recorded" : "No consultations match your filters"}
            </h5>
            <p className="empty-desc">
              {doctorRecords.length === 0
                ? "Consultations booked with this doctor will appear here."
                : "Try a different patient name, status or date range."}
            </p>
          </div>
        ) : (
          <>
            <div className="consult-table-scroll">
              <table className="consult-table consult-records-table">
                <thead>
                  <tr><th>Patient Name</th><th>Consultation Date</th><th>Consultation Type</th><th>Status</th><th>Meeting</th></tr>
                </thead>
                <tbody>
                  {filteredRecords.slice(0, visibleCount).map((record) => (
                    <tr key={record.id}>
                      <td data-label="Patient">{record.patientName}</td>
                      <td data-label="Date">
                        {record.date || "—"}
                        {record.time && <small>{record.time}</small>}
                      </td>
                      <td data-label="Type">{record.type}</td>
                      <td data-label="Status"><StatusBadge record={record} /></td>
                      <td data-label="Meeting">{getMeetingOutcomeLabel(record.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="consult-footer">
              <span>Showing {Math.min(visibleCount, filteredRecords.length)} of {filteredRecords.length}</span>
              {visibleCount < filteredRecords.length && (
                <button type="button" className="consult-more" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
                  Show more
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="doctors-section admin-consultations">
      <div className="consult-header">
        <div className="consult-heading">
          <h2>Consultations</h2>
          <p>Consultation activity for every doctor, taken from booked appointment records.</p>
        </div>
        <button type="button" className="consult-more" onClick={load} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="reg-alert reg-alert-danger consult-alert" role="alert">
          <FontAwesomeIcon icon={faTimes} />
          <span>{error}</span>
        </div>
      )}

      <div className="consult-summary-grid">
        <div className="consult-summary-card primary">
          <span className="consult-summary-icon"><FontAwesomeIcon icon={faStethoscope} /></span>
          <div>
            <strong>{loading ? "—" : overall.total}</strong>
            <span>Total Consultations{dateFilterActive ? " (date range)" : ""}</span>
          </div>
        </div>
        <div className="consult-summary-card">
          <span className="consult-summary-icon completed"><FontAwesomeIcon icon={faCheckCircle} /></span>
          <div><strong>{loading ? "—" : overall.successful}</strong><span>Successful</span></div>
        </div>
        <div className="consult-summary-card">
          <span className="consult-summary-icon pending"><FontAwesomeIcon icon={faClock} /></span>
          <div><strong>{loading ? "—" : overall.pending}</strong><span>Pending</span></div>
        </div>
      </div>

      <div className="consult-filters">
        <div className="consult-search">
          <FontAwesomeIcon icon={faSearch} aria-hidden="true" />
          <input
            type="search"
            value={doctorSearch}
            onChange={(event) => setDoctorSearch(event.target.value)}
            placeholder="Search doctors by name..."
            aria-label="Search doctors"
          />
        </div>
        <DateRangeFilter from={range.from} to={range.to} onChange={setRange} />
      </div>

      {loading ? (
        <div className="doctors-empty">Loading consultations...</div>
      ) : doctorRows.length === 0 ? (
        <div className="doctors-empty">
          <div className="empty-icon"><FontAwesomeIcon icon={faStethoscope} /></div>
          <h5 className="empty-title">{doctorSearch ? "No doctors match your search" : "No doctors found"}</h5>
          <p className="empty-desc">{doctorSearch ? "Try another doctor name." : "Registered doctors will appear here."}</p>
        </div>
      ) : (
        <div className="consult-table-scroll">
          <table className="consult-table consult-doctors-table">
            <thead>
              <tr>
                <th>Doctor Name</th>
                <th className="num">Total Consultations</th>
                <th className="num">Successful Consultations</th>
                <th className="num">Pending Consultations</th>
                <th className="num">Cancelled</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {doctorRows.map(({ doctor, summary }) => (
                <tr key={doctor.key}>
                  <td data-label="Doctor">
                    <div className="consult-doctor-name">
                      <span>{doctor.name}</span>
                      {doctor.isVip && <span className="consult-vip">VIP</span>}
                    </div>
                    {doctor.specialization && <small>{doctor.specialization}</small>}
                  </td>
                  <td className="num" data-label="Total">{summary.total}</td>
                  <td className="num" data-label="Successful">{summary.successful}</td>
                  <td className="num" data-label="Pending">{summary.pending}</td>
                  <td className="num" data-label="Cancelled">{summary.cancelled}</td>
                  <td data-label="">
                    <button type="button" className="consult-view" onClick={() => openDoctor(doctor.key)}>
                      <FontAwesomeIcon icon={faEye} aria-hidden="true" /> View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="consult-note">
        <FontAwesomeIcon icon={faInfoCircle} aria-hidden="true" />
        <span>
          Each booked appointment is one consultation. <b>Successful</b> means the patient's payment succeeded.
          <b> Pending</b> means the payment has not succeeded yet, and <b>Cancelled</b> consultations are counted
          separately. Duplicate records for the same payment are counted once.
          {data.duplicatesIgnored > 0 && ` ${data.duplicatesIgnored} duplicate record(s) were ignored.`}
        </span>
      </p>
    </div>
  );
}
