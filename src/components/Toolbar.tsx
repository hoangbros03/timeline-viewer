import React from 'react';
import styles from '../styles/Toolbar.module.css';

export const Toolbar: React.FC = () => {
  return (
    <div className={styles.toolbar}>
      {/* Logo */}
      <div className={styles.logo}>
        <div className={styles.logoIcon}>
          <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
            <rect width="32" height="32" rx="6" fill="#101827"/>
            <rect x="4" y="9" width="13" height="5" rx="2.5" fill="#678fff"/>
            <rect x="8" y="18" width="19" height="5" rx="2.5" fill="#a78bfa"/>
          </svg>
        </div>
        <span className={styles.logoText}>
          Timeline<span className={styles.logoAccent}>Viewer</span>
        </span>
      </div>

      <div className={styles.divider} />

      <span className={styles.breadcrumb}>
        <span className={styles.breadcrumbActive}>Trace</span>
      </span>
    </div>
  );
};
