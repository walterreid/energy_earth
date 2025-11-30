import { useEffect, useState } from 'react';
import './ToastNotification.css';

interface ToastNotificationProps {
  message: string;
  type?: 'success' | 'error' | 'info';
  duration?: number; // milliseconds
  onClose?: () => void;
}

export default function ToastNotification({
  message,
  type = 'info',
  duration = 3000,
  onClose,
}: ToastNotificationProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    // Start fading out after duration
    const fadeTimer = setTimeout(() => {
      setIsFading(true);
    }, duration - 500); // Start fade 500ms before hiding

    // Hide completely after fade
    const hideTimer = setTimeout(() => {
      setIsVisible(false);
      if (onClose) {
        onClose();
      }
    }, duration);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [duration, onClose]);

  if (!isVisible) return null;

  return (
    <div className={`toast-notification toast-${type} ${isFading ? 'toast-fading' : ''}`}>
      <div className="toast-content">
        {type === 'error' && <span className="toast-icon">⚠️</span>}
        {type === 'success' && <span className="toast-icon">✓</span>}
        {type === 'info' && <span className="toast-icon">ℹ️</span>}
        <span className="toast-message">{message}</span>
      </div>
    </div>
  );
}

