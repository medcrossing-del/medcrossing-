
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { db } from '../../lib/firebase';
import { collection, addDoc, query, where, orderBy, getDocs, limit } from 'firebase/firestore';

const Vitals = ({ onBack }) => {
  const [showInputModal, setShowInputModal] = useState(false);
  const [vitalsData, setVitalsData] = useState([
    {
      id: 1,
      percentage: 93,
      label: 'Heart Rate',
      color: '#4285F4',
      icon: '/images/heartrate.svg',
      valueTag: '93 BPM',
      unit: 'BPM'
    },
    {
      id: 2,
      percentage: 104,
      label: 'Blood Pressure',
      color: '#8C181B',
      icon: '/images/bloodpressure.svg',
      valueTag: '104/70 mmHg',
      unit: 'mmHg'
    },
    {
      id: 3,
      percentage: 150,
      label: 'Glucose Level',
      color: '#34A853',
      icon: '/images/gulocoselevel.svg',
      valueTag: '150 mg/dL',
      unit: 'mg/dL'
    }
  ]);

  const [inputValues, setInputValues] = useState({
    heartRate: '',
    bloodPressureSystolic: '',
    bloodPressureDiastolic: '',
    glucoseLevel: ''
  });

  // Load latest vitals from database on component mount
  useEffect(() => {
    const loadLatestVitals = async () => {
      try {
        const userData = JSON.parse(localStorage.getItem('userData') || '{}');
        const patientEmail = userData.email;

        if (!patientEmail) return;

        // Query latest vitals record for this patient
        const vitalsQuery = query(
          collection(db, 'vitals'),
          where('patientEmail', '==', patientEmail),
          orderBy('recordedAt', 'desc'),
          limit(1)
        );

        const querySnapshot = await getDocs(vitalsQuery);
        
        if (!querySnapshot.empty) {
          const latestVitals = querySnapshot.docs[0].data();
          
          // Update vitals display with latest data
          const updatedVitals = vitalsData.map(vital => {
            if (vital.id === 1) { // Heart Rate
              return {
                ...vital,
                percentage: latestVitals.heartRate,
                valueTag: `${latestVitals.heartRate} BPM`
              };
            } else if (vital.id === 2) { // Blood Pressure
              return {
                ...vital,
                percentage: latestVitals.bloodPressureSystolic,
                valueTag: `${latestVitals.bloodPressureSystolic}/${latestVitals.bloodPressureDiastolic} mmHg`
              };
            } else if (vital.id === 3) { // Glucose Level
              return {
                ...vital,
                percentage: latestVitals.glucoseLevel,
                valueTag: `${latestVitals.glucoseLevel} mg/dL`
              };
            }
            return vital;
          });
          
          setVitalsData(updatedVitals);
        }
      } catch (error) {
        console.error('Error loading vitals:', error);
      }
    };

    loadLatestVitals();
  }, []);

  const handleInputChange = (field, value) => {
    setInputValues(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleUpdateVitals = async () => {
    if (!inputValues.heartRate || !inputValues.bloodPressureSystolic || !inputValues.bloodPressureDiastolic || !inputValues.glucoseLevel) {
      alert('Please fill in all vital signs');
      return;
    }

    try {
      // Get user data from localStorage
      const userData = JSON.parse(localStorage.getItem('userData') || '{}');
      const patientEmail = userData.email;

      if (!patientEmail) {
        alert('User not logged in');
        return;
      }

      // Prepare vitals data for database
      const vitalsRecord = {
        patientEmail: patientEmail,
        heartRate: parseInt(inputValues.heartRate),
        bloodPressureSystolic: parseInt(inputValues.bloodPressureSystolic),
        bloodPressureDiastolic: parseInt(inputValues.bloodPressureDiastolic),
        glucoseLevel: parseInt(inputValues.glucoseLevel),
        recordedAt: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };

      // Save to Firestore
      await addDoc(collection(db, 'vitals'), vitalsRecord);

      // Update local state
      const updatedVitals = vitalsData.map(vital => {
        if (vital.id === 1) { // Heart Rate
          return {
            ...vital,
            percentage: parseInt(inputValues.heartRate),
            valueTag: `${inputValues.heartRate} BPM`
          };
        } else if (vital.id === 2) { // Blood Pressure
          return {
            ...vital,
            percentage: parseInt(inputValues.bloodPressureSystolic),
            valueTag: `${inputValues.bloodPressureSystolic}/${inputValues.bloodPressureDiastolic} mmHg`
          };
        } else if (vital.id === 3) { // Glucose Level
          return {
            ...vital,
            percentage: parseInt(inputValues.glucoseLevel),
            valueTag: `${inputValues.glucoseLevel} mg/dL`
          };
        }
        return vital;
      });

      setVitalsData(updatedVitals);
      setShowInputModal(false);
      setInputValues({
        heartRate: '',
        bloodPressureSystolic: '',
        bloodPressureDiastolic: '',
        glucoseLevel: ''
      });

      alert('Vitals saved successfully!');
    } catch (error) {
      console.error('Error saving vitals:', error);
      alert('Error saving vitals. Please try again.');
    }
  };

  const VitalCard = ({ percentage, color, label, icon, valueTag }) => {
    return (
      <div className="d-flex flex-column align-items-center">
        <div className="position-relative mb-3">
          {/* Main SVG Background */}
          <div className="position-relative">
            <Image
              src={icon}
              alt={label}
              width={130}
              height={130}
              style={{
                filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.1))'
              }}
            />
            
            {/* Percentage Text Overlay */}
            <div
              className="position-absolute top-50 start-50 translate-middle text-center"
              style={{ zIndex: 2 }}
            >
              <div
                style={{
                  fontSize: '1.8rem',
                  fontWeight: 'bold',
                  color: '#333',
                  textShadow: '0 1px 3px rgba(0,0,0,0.1)'
                }}
              >
                {percentage}
              </div>
            </div>

            {/* Percentage Tag in Top Right */}
            <div
              className="position-absolute"
              style={{
                top: '-5px',
                right: '-10px',
                background: color,
                color: 'white',
                padding: '4px 8px',
                borderRadius: '12px',
                fontSize: '0.75rem',
                fontWeight: 'bold',
                boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                zIndex: 3
              }}
            >
              {valueTag}
            </div>

            {/* Small Icon in Corner */}
            <div
              className="position-absolute"
              style={{
                top: '8px',
                right: '8px',
                background: '#fff',
                borderRadius: '50%',
                padding: '6px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                zIndex: 2,
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <div
                style={{
                  width: '16px',
                  height: '16px',
                  background: color,
                  borderRadius: '50%',
                  position: 'relative'
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    color: 'white',
                    fontSize: '8px',
                    fontWeight: 'bold'
                  }}
                >
                  {label === 'Heart Rate' ? '♥' : label === 'Blood Pressure' ? '⊕' : '◐'}
                </span>
              </div>
            </div>
          </div>
        </div>
        
        <h6 className="fw-bold text-center mb-0" style={{ color: '#333', fontSize: '0.95rem' }}>
          {label}
        </h6>
      </div>
    );
  };

  return (
    <section className="bg-white rounded-3 shadow-sm p-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h5 className="fw-bold mb-0" style={{ fontSize: '1.25rem' }}>
          Record Your Vitals
        </h5>
        <button
          onClick={onBack}
          className="btn btn-outline-secondary btn-sm"
          style={{ borderRadius: '6px' }}
        >
          Back to Dashboard
        </button>
      </div>

      {/* Vitals Cards Container */}
      <div className="row justify-content-center g-4 mb-4">
        {vitalsData.map((vital) => (
          <div key={vital.id} className="col-md-4 col-sm-6">
            <div
              className="card border-0 h-100 p-4"
              style={{
                background: '#fafafa',
                borderRadius: '16px',
                minHeight: '200px',
                transition: 'transform 0.3s ease, box-shadow 0.3s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-5px)';
                e.currentTarget.style.boxShadow = '0 8px 25px rgba(0, 0, 0, 0.15)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = 'none';
              }}
            >
              <div className="card-body d-flex flex-column justify-content-center align-items-center p-0">
                <VitalCard
                  percentage={vital.percentage}
                  color={vital.color}
                  label={vital.label}
                  icon={vital.icon}
                  valueTag={vital.valueTag}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Update Vitals Button */}
      <div className="text-center">
        <button
          onClick={() => setShowInputModal(true)}
          className="btn text-white fw-bold px-5 py-3"
          style={{
            background: '#8C181B',
            borderRadius: '8px',
            fontSize: '1rem',
            border: 'none',
            transition: 'all 0.3s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = '#7C1922';
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.boxShadow = '0 4px 15px rgba(140, 24, 27, 0.3)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = '#8C181B';
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          Update Vitals
        </button>
      </div>

      {/* Input Modal */}
      {showInputModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2000,
          }}
        >
          <div
            style={{
              backgroundColor: 'white',
              padding: '30px',
              borderRadius: '16px',
              width: '90%',
              maxWidth: '500px',
              maxHeight: '80vh',
              overflow: 'auto',
              boxShadow: '0 20px 40px rgba(0,0,0,0.1)'
            }}
          >
            <h4 style={{ 
              marginBottom: '25px', 
              color: '#333', 
              fontWeight: 'bold',
              textAlign: 'center',
              fontSize: '1.5rem'
            }}>
              Update Your Vitals
            </h4>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Heart Rate Input */}
              <div>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontWeight: '600',
                  color: '#4285F4',
                  fontSize: '14px'
                }}>
                  ♥ Heart Rate (BPM)
                </label>
                <input
                  type="number"
                  value={inputValues.heartRate}
                  onChange={(e) => handleInputChange('heartRate', e.target.value)}
                  placeholder="Enter heart rate (e.g., 72)"
                  style={{
                    width: '100%',
                    padding: '12px 15px',
                    border: '2px solid #e9ecef',
                    borderRadius: '8px',
                    fontSize: '14px',
                    transition: 'border-color 0.3s ease',
                    outline: 'none'
                  }}
                  onFocus={(e) => e.target.style.borderColor = '#4285F4'}
                  onBlur={(e) => e.target.style.borderColor = '#e9ecef'}
                />
              </div>

              {/* Blood Pressure Inputs */}
              <div>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontWeight: '600',
                  color: '#8C181B',
                  fontSize: '14px'
                }}>
                  ⊕ Blood Pressure (mmHg)
                </label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <input
                    type="number"
                    value={inputValues.bloodPressureSystolic}
                    onChange={(e) => handleInputChange('bloodPressureSystolic', e.target.value)}
                    placeholder="Systolic (e.g., 120)"
                    style={{
                      flex: 1,
                      padding: '12px 15px',
                      border: '2px solid #e9ecef',
                      borderRadius: '8px',
                      fontSize: '14px',
                      transition: 'border-color 0.3s ease',
                      outline: 'none'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#8C181B'}
                    onBlur={(e) => e.target.style.borderColor = '#e9ecef'}
                  />
                  <span style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    fontSize: '18px', 
                    color: '#666',
                    fontWeight: 'bold'
                  }}>/</span>
                  <input
                    type="number"
                    value={inputValues.bloodPressureDiastolic}
                    onChange={(e) => handleInputChange('bloodPressureDiastolic', e.target.value)}
                    placeholder="Diastolic (e.g., 80)"
                    style={{
                      flex: 1,
                      padding: '12px 15px',
                      border: '2px solid #e9ecef',
                      borderRadius: '8px',
                      fontSize: '14px',
                      transition: 'border-color 0.3s ease',
                      outline: 'none'
                    }}
                    onFocus={(e) => e.target.style.borderColor = '#8C181B'}
                    onBlur={(e) => e.target.style.borderColor = '#e9ecef'}
                  />
                </div>
              </div>

              {/* Glucose Level Input */}
              <div>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontWeight: '600',
                  color: '#34A853',
                  fontSize: '14px'
                }}>
                  ◐ Glucose Level (mg/dL)
                </label>
                <input
                  type="number"
                  value={inputValues.glucoseLevel}
                  onChange={(e) => handleInputChange('glucoseLevel', e.target.value)}
                  placeholder="Enter glucose level (e.g., 95)"
                  style={{
                    width: '100%',
                    padding: '12px 15px',
                    border: '2px solid #e9ecef',
                    borderRadius: '8px',
                    fontSize: '14px',
                    transition: 'border-color 0.3s ease',
                    outline: 'none'
                  }}
                  onFocus={(e) => e.target.style.borderColor = '#34A853'}
                  onBlur={(e) => e.target.style.borderColor = '#e9ecef'}
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{
              display: 'flex',
              gap: '15px',
              justifyContent: 'flex-end',
              marginTop: '30px'
            }}>
              <button
                onClick={() => {
                  setShowInputModal(false);
                  setInputValues({
                    heartRate: '',
                    bloodPressureSystolic: '',
                    bloodPressureDiastolic: '',
                    glucoseLevel: ''
                  });
                }}
                style={{
                  padding: '12px 24px',
                  border: '2px solid #ddd',
                  backgroundColor: 'white',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                  transition: 'all 0.3s ease'
                }}
                onMouseEnter={(e) => {
                  e.target.style.backgroundColor = '#f8f9fa';
                  e.target.style.borderColor = '#adb5bd';
                }}
                onMouseLeave={(e) => {
                  e.target.style.backgroundColor = 'white';
                  e.target.style.borderColor = '#ddd';
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateVitals}
                style={{
                  padding: '12px 24px',
                  border: 'none',
                  backgroundColor: '#8C181B',
                  color: 'white',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '600',
                  transition: 'all 0.3s ease'
                }}
                onMouseEnter={(e) => {
                  e.target.style.backgroundColor = '#7C1922';
                  e.target.style.transform = 'translateY(-1px)';
                  e.target.style.boxShadow = '0 4px 12px rgba(140, 24, 27, 0.3)';
                }}
                onMouseLeave={(e) => {
                  e.target.style.backgroundColor = '#8C181B';
                  e.target.style.transform = 'translateY(0)';
                  e.target.style.boxShadow = 'none';
                }}
              >
                Save Vitals
              </button>
            </div>
          </div>
        </div>
      )}

      
    </section>
  );
};

export default Vitals;
