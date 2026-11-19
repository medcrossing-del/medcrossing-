
"use client";
import React from 'react';
import { useNotifications } from '../../contexts/NotificationContext';
import { ProfessionalNotification } from '../SuccessMessage/SuccessMessage';

const NotificationContainer = () => {
  const { activeNotifications, removeActiveNotification } = useNotifications();

  return (
    <>
      {activeNotifications.map((notification) => (
        <ProfessionalNotification
          key={notification.id}
          type={notification.type}
          title={notification.title}
          message={notification.message}
          isVisible={true}
          onClose={() => removeActiveNotification(notification.id)}
          duration={0} // Duration is handled by context
          position={notification.position}
        />
      ))}
    </>
  );
};

export default NotificationContainer;
export { NotificationContainer };
