// Payment Amount Quick Fix - Run in Browser Console
// Copy and paste this in browser console on payment page

console.log("🔧 Payment Amount Quick Fix");
console.log("===========================");

// Check current localStorage
const currentPending = localStorage.getItem("pendingAppointment");
console.log("📄 Current pending appointment:", currentPending);

if (currentPending) {
  try {
    const data = JSON.parse(currentPending);
    console.log("💰 Current amount data:", {
      amount: data.amount,
      type: typeof data.amount,
      isValid: data.amount >= 50,
      consultationFeeUSD: data.consultationFeeUSD,
      consultationFee: data.consultationFee
    });
    
    // Fix amount if invalid
    if (!data.amount || typeof data.amount !== 'number' || data.amount < 50) {
      console.log("🔧 Fixing invalid amount...");
      
      // Try to calculate from consultation fee
      let fixedAmount = 5000; // Default $50
      
      if (data.consultationFeeUSD && typeof data.consultationFeeUSD === 'number') {
        fixedAmount = Math.max(data.consultationFeeUSD * 100, 5000);
        console.log("✅ Calculated amount from consultation fee:", fixedAmount);
      } else if (data.consultationFee && typeof data.consultationFee === 'number') {
        // If consultation fee is in PKR, convert to USD cents
        const usdAmount = (data.consultationFee / 280) * 100; // Assuming 280 PKR = 1 USD
        fixedAmount = Math.max(Math.round(usdAmount), 5000);
        console.log("✅ Calculated amount from PKR consultation fee:", fixedAmount);
      }
      
      // Update the appointment data
      data.amount = fixedAmount;
      data.consultationFeeUSD = data.consultationFeeUSD || (fixedAmount / 100);
      
      // Save back to localStorage
      localStorage.setItem("pendingAppointment", JSON.stringify(data));
      
      console.log("✅ Fixed appointment data saved:", {
        newAmount: data.amount,
        inDollars: (data.amount / 100).toFixed(2),
        consultationFeeUSD: data.consultationFeeUSD
      });
      
      // Refresh the page to apply changes
      console.log("🔄 Refreshing page to apply fixes...");
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } else {
      console.log("✅ Amount is already valid");
    }
  } catch (error) {
    console.error("❌ Error parsing appointment data:", error);
    console.log("🔧 Creating new valid appointment data...");
    createValidAppointmentData();
  }
} else {
  console.log("⚠️ No pending appointment found");
  console.log("🔧 Creating test appointment data...");
  createValidAppointmentData();
}

function createValidAppointmentData() {
  const validData = {
    amount: 5000, // $50 in cents
    consultationFeeUSD: 50,
    consultationFee: 14000, // 50 USD * 280 PKR
    doctorId: "test_doctor",
    doctorName: "Dr. Test",
    doctorEmail: "doctor@test.com",
    patientName: "Test Patient",
    patientEmail: "patient@test.com",
    patientPhone: "+923001234567",
    selectedDate: new Date().toISOString().split('T')[0],
    selectedTime: "10:00 AM",
    duration: "15 Min",
    reason: "General consultation",
    specialty: "General Medicine",
    age: "30",
    gender: "male"
  };
  
  localStorage.setItem("pendingAppointment", JSON.stringify(validData));
  console.log("✅ Valid test appointment data created");
  console.log("🔄 Refresh the page to use the new data");
}

// Additional debugging function
window.debugPaymentAmount = function() {
  console.log("🔍 Payment Amount Debug Info");
  console.log("============================");
  
  const pending = localStorage.getItem("pendingAppointment");
  if (pending) {
    const data = JSON.parse(pending);
    console.table({
      "Amount": data.amount,
      "Type": typeof data.amount,
      "Valid (>=50)": data.amount >= 50,
      "In Dollars": data.amount ? `$${(data.amount/100).toFixed(2)}` : "N/A",
      "Consultation Fee USD": data.consultationFeeUSD,
      "Consultation Fee PKR": data.consultationFee
    });
  }
  
  console.log("📱 Other localStorage items:");
  console.log("selectedDoctorId:", localStorage.getItem("selectedDoctorId"));
  console.log("selectedDate:", localStorage.getItem("selectedDate"));
  console.log("selectedTime:", localStorage.getItem("selectedTime"));
};

console.log("💡 Available functions:");
console.log("- window.debugPaymentAmount() - Debug current payment data");
console.log("- createValidAppointmentData() - Create valid test data");

console.log("\n🎯 Quick fixes applied! If amount error persists:");
console.log("1. Run: window.debugPaymentAmount()");
console.log("2. Check browser Network tab for API request details");
console.log("3. Clear localStorage and try again");
console.log("4. Contact support if issue persists");

export { createValidAppointmentData };