import React from 'react';
import { Crown, Check } from 'lucide-react';
import styles from '../../styles/Loader.module.css';

const LuxuryLoader = ({ message = 'Please wait...', variant = 'loading' }) => {
  const isSuccess = variant === 'success';

  return (
    <div className={styles.luxuryLoaderOverlay}>
      <div className={styles.crestSpinner}>
        {isSuccess ? (
          <>
            <div className={styles.ringSuccess}></div>
            <div className={styles.crestCoreSuccess}>
              <Check size={24} strokeWidth={3} />
            </div>
          </>
        ) : (
          <>
            <div className={styles.ringOuter}></div>
            <div className={styles.ringInner}></div>
            <div className={styles.crestCore}>
              <Crown size={22} />
            </div>
          </>
        )}
      </div>
      <div className={styles.loaderBrandText}>LuxuryStay</div>
      <div className={isSuccess ? styles.loaderSubTextSuccess : styles.loaderSubText}>
        {message}
      </div>
    </div>
  );
};

export default LuxuryLoader;