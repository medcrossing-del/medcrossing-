
"use client";
import React from "react";
import VipDoctorProfile from "../../../components/DoctorProfile/VipDoctorProfile";

export default function VipDoctorProfilePage({ params }) {
  const { id } = params;

  return (
    <div style={{ fontFamily: "Gilroy-Regular" }}>
      <VipDoctorProfile doctorId={id} />
    </div>
  );
}
