// Payment Amount Debug Helper
// Run this in browser console to check appointment data

console.log("🔍 Debugging Payment Amount Issue");
console.log("================================");

// Check localStorage for appointment data
const pendingAppointment = localStorage.getItem("pendingAppointment");
console.log("📄 Pending Appointment Data:", pendingAppointment);

if (pendingAppointment) {
  try {
    const appointmentData = JSON.parse(pendingAppointment);
    console.log("📋 Parsed Appointment Data:", appointmentData);
    console.log("💰 Amount Details:", {
      amount: appointmentData.amount,
      type: typeof appointmentData.amount,
      isValid: appointmentData.amount >= 50,
      inDollars: appointmentData.amount ? (appointmentData.amount / 100).toFixed(2) : 'N/A'
    });
  } catch (error) {
    console.error("❌ Error parsing appointment data:", error);
  }
} else {
  console.log("⚠️ No pending appointment found");
  console.log("💡 Creating test appointment data...");
  
  const testAppointment = {
    amount: 5000, // $50.00
    doctorId: "test_doctor",
    doctorName: "Dr. Test",
    patientName: "Test Patient",
    appointmentDate: "2024-01-15",
    appointmentTime: "10:00 AM",
    duration: "15 Min"
  };
  
  localStorage.setItem("pendingAppointment", JSON.stringify(testAppointment));
  console.log("✅ Test appointment data created:", testAppointment);
}

// Check other relevant localStorage items
console.log("\n📱 Other localStorage items:");
console.log("selectedDoctorId:", localStorage.getItem("selectedDoctorId"));
console.log("selectedDate:", localStorage.getItem("selectedDate"));
console.log("selectedTime:", localStorage.getItem("selectedTime"));
console.log("userData:", localStorage.getItem("userData"));

// Test payment amount validation
function validatePaymentAmount(amount) {
  console.log(`\n🧪 Testing amount: ${amount}`);
  console.log("Type:", typeof amount);
  console.log("Is number:", typeof amount === 'number');
  console.log("Is >= 50:", amount >= 50);
  console.log("Valid for Stripe:", typeof amount === 'number' && amount >= 50);
  return typeof amount === 'number' && amount >= 50;
}

// Test different amount values
console.log("\n🧪 Amount Validation Tests:");
validatePaymentAmount(5000); // $50 - should be valid
validatePaymentAmount(50);   // $0.50 - minimum valid
validatePaymentAmount(49);   // $0.49 - should be invalid
validatePaymentAmount("5000"); // String - should be invalid
validatePaymentAmount(null);   // null - should be invalid
validatePaymentAmount(undefined); // undefined - should be invalid

console.log("\n💡 To fix the issue:");
console.log("1. Ensure appointment data has valid 'amount' field (number >= 50)");
console.log("2. Check how appointment is created in the booking flow");
console.log("3. Verify amount is passed correctly from form to payment page");

export { validatePaymentAmount };