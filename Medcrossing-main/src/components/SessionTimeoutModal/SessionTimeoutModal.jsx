"use client";

import React from "react";

const SessionTimeoutModal = ({
  isOpen,
  secondsLeft,
  onStayLoggedIn,
  onLogoutNow,
}) => {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="modal fade show d-block"
      tabIndex="-1"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-timeout-modal-title"
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
    >
      <div className="modal-dialog modal-dialog-centered" role="document">
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title" id="session-timeout-modal-title">
              Session Timeout Warning
            </h5>
          </div>
          <div className="modal-body">
            <p className="mb-2">
              You have been inactive. For security, your session will end automatically.
            </p>
            <p className="mb-0 fw-bold">Auto logout in {secondsLeft} seconds.</p>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" onClick={onLogoutNow}>
              Logout Now
            </button>
            <button type="button" className="btn btn-danger" onClick={onStayLoggedIn}>
              Stay Logged In
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SessionTimeoutModal;