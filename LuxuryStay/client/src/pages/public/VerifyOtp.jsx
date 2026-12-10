import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  Crown,
  ShieldCheck,
  Clock,
  RefreshCw,
  ArrowRight,
  MailCheck,
  AlertCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import styles from '../../styles/Auth.module.css';

const VerifyOtp = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const email = location.state?.email || '';
  const initialExpiry = Number(location.state?.expiresInSeconds) || 120;
  const initialCooldown = Number(location.state?.cooldownSeconds) || 60;

  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [expirySec, setExpirySec] = useState(initialExpiry);
  const [cooldownSec, setCooldownSec] = useState(initialCooldown);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [infoMsg, setInfoMsg] = useState(
    location.state?.message || 'We sent a 6-digit verification code to your email.'
  );
  const [loaderState, setLoaderState] = useState({
    active: false,
    variant: 'loading',
    message: 'Verifying Security Code...',
  });

  const inputRefs = useRef([]);

  useEffect(() => {
    if (!email) {
      navigate('/register', { replace: true });
    }
  }, [email, navigate]);

  // 2-Minute OTP Expiry Countdown
  useEffect(() => {
    if (expirySec <= 0) return;
    const timer = setInterval(() => {
      setExpirySec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [expirySec]);

  // 60-Second Resend Cooldown Countdown
  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  const handleMouseMove = (e) => {
    if (window.innerWidth <= 960) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 5;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -5;
    setTilt({ x, y });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const formatTimer = (totalSec) => {
    const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleDigitChange = (index, value) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      const updated = [...digits];
      updated[index] = '';
      setDigits(updated);
      return;
    }

    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const updated = ['', '', '', '', '', ''];
      chars.forEach((ch, idx) => {
        updated[idx] = ch;
      });
      setDigits(updated);
      const nextFocus = Math.min(5, chars.length);
      inputRefs.current[nextFocus]?.focus();
      return;
    }

    const updated = [...digits];
    updated[index] = clean;
    setDigits(updated);

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const updated = ['', '', '', '', '', ''];
    pasted.split('').forEach((ch, i) => {
      updated[i] = ch;
    });
    setDigits(updated);
    const focusIdx = Math.min(5, pasted.length - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');

    const code = digits.join('');
    if (code.length !== 6) {
      setError('Please enter the complete 6-digit verification code.');
      return;
    }

    if (expirySec <= 0) {
      setError('This OTP has expired. Please click "Resend OTP" to get a new code.');
      return;
    }

    setLoaderState({
      active: true,
      variant: 'loading',
      message: 'Verifying Security Code...',
    });

    try {
      const res = await api.post('/auth/verify-otp', { email, otp: code });
      const { accessToken, user: verifiedUser } = res.data;

      setLoaderState({
        active: true,
        variant: 'success',
        message: 'Email Verified! Entering LuxuryStay Portal...',
      });

      login(verifiedUser, accessToken);

      setTimeout(() => {
        const role = (verifiedUser.role || 'guest').toLowerCase();
        if (
          ['admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'].includes(role)
        ) {
          navigate('/admin/dashboard', { replace: true });
        } else {
          navigate('/guest-portal', { replace: true });
        }
      }, 1500);
    } catch (err) {
      setLoaderState({ active: false, variant: 'loading', message: '' });
      if (err.response?.data?.expired) {
        setExpirySec(0);
      }
      setError(err.response?.data?.message || 'OTP verification failed');
    }
  };

  const handleResend = async () => {
    if (cooldownSec > 0 || resending) return;
    setError('');
    setResending(true);

    try {
      const res = await api.post('/auth/resend-otp', { email });
      setDigits(['', '', '', '', '', '']);
      setExpirySec(res.data?.expiresInSeconds || 120);
      setCooldownSec(res.data?.cooldownSeconds || 60);
      setInfoMsg(res.data?.message || 'New 6-digit OTP sent to your inbox!');
      inputRefs.current[0]?.focus();
    } catch (err) {
      if (err.response?.data?.cooldownSeconds) {
        setCooldownSec(err.response.data.cooldownSeconds);
      }
      setError(err.response?.data?.message || 'Could not resend OTP');
    } finally {
      setResending(false);
    }
  };

  return (
    <>
      {loaderState.active && (
        <LuxuryLoader variant={loaderState.variant} message={loaderState.message} />
      )}

      <div className={styles.authScene}>
        <div className={styles.bgLayer}></div>
        <div className={styles.skyCanvas}>
          <div className={styles.starsLayerOne}></div>
          <div className={styles.starsLayerTwo}></div>
          <div className={styles.shootingStarOne}></div>
          <div className={styles.shootingStarTwo}></div>
        </div>
        <div className={styles.ambientGlowOne}></div>
        <div className={styles.ambientGlowTwo}></div>

        <div className={styles.authContainer}>
          {/* Left Branding */}
          <div className={styles.showcaseSide}>
            <div className={styles.brandHeader}>
              <div className={styles.brandEmblem}>
                <Crown color="#DCA442" size={22} />
              </div>
              <div className={styles.brandName}>
                Luxury<span>Stay</span>
              </div>
            </div>

            <h1 className={styles.showcaseTitle}>
              Two-Step <span>Identity</span> Protection
            </h1>

            <p className={styles.showcaseTagline}>
              Encrypted One-Time Passcode Verification
            </p>
          </div>

          {/* Right OTP Card */}
          <div
            className={styles.floatingFormWrapper}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            <div className={styles.mobileBrandBar}>
              <div className={styles.brandEmblem}>
                <Crown color="#DCA442" size={20} />
              </div>
              <div className={styles.brandName}>
                Luxury<span>Stay</span>
              </div>
            </div>

            <div
              className={styles.tiltInner}
              style={{ transform: `rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)` }}
            >
              <div className={styles.glowBorderShell}>
                <div className={styles.glassFormCard}>
                  <span className={styles.cornerTL}></span>
                  <span className={styles.cornerTR}></span>
                  <span className={styles.cornerBL}></span>
                  <span className={styles.cornerBR}></span>

                  <div className={styles.vipBadgeStrip}>
                    <span className={styles.vipLine}></span>
                    <span>Email Security Gate</span>
                    <span className={styles.vipLine}></span>
                  </div>

                  <div className={styles.otpIconBadge}>
                    <ShieldCheck size={24} color="#DCA442" />
                  </div>

                  <h2 className={styles.cardHeading} style={{ textAlign: 'center' }}>
                    Verify Your Email
                  </h2>
                  <p className={styles.cardSub} style={{ textAlign: 'center' }}>
                    Code sent to <strong style={{ color: '#DCA442' }}>{email}</strong>
                  </p>

                  {/* Live 2-Minute Expiry Pill */}
                  <div
                    className={`${styles.otpTimerBar} ${
                      expirySec === 0
                        ? styles.otpTimerExpired
                        : expirySec <= 30
                        ? styles.otpTimerWarning
                        : ''
                    }`}
                  >
                    {expirySec > 0 ? (
                      <>
                        <Clock size={14} />
                        <span>
                          Code expires in <strong>{formatTimer(expirySec)}</strong>
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertCircle size={14} />
                        <span>OTP Expired — Request a new code below</span>
                      </>
                    )}
                  </div>

                  {infoMsg && !error && (
                    <div className={styles.infoBanner}>
                      <MailCheck size={15} />
                      <span>{infoMsg}</span>
                    </div>
                  )}

                  {error && <div className={styles.errorBanner}>{error}</div>}

                  <form onSubmit={handleVerify}>
                    <div className={styles.otpBoxesRow} onPaste={handlePaste}>
                      {digits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => (inputRefs.current[idx] = el)}
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          autoFocus={idx === 0}
                          value={digit}
                          onChange={(e) => handleDigitChange(idx, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(idx, e)}
                          className={`${styles.otpDigitBox} ${
                            digit ? styles.otpDigitFilled : ''
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="submit"
                      className={styles.submitBtn}
                      disabled={expirySec === 0}
                      style={{ opacity: expirySec === 0 ? 0.55 : 1 }}
                    >
                      Verify &amp; Continue <ArrowRight size={16} />
                    </button>
                  </form>

                  <div className={styles.resendRow}>
                    <span>Didn&apos;t receive the email?</span>
                    <button
                      type="button"
                      className={styles.resendBtn}
                      disabled={cooldownSec > 0 || resending}
                      onClick={handleResend}
                    >
                      <RefreshCw size={13} className={resending ? styles.spinSlow : ''} />
                      {cooldownSec > 0
                        ? `Resend in ${cooldownSec}s`
                        : resending
                        ? 'Sending...'
                        : 'Resend OTP'}
                    </button>
                  </div>

                  <p className={styles.bottomPrompt}>
                    Wrong email address? <Link to="/register">Register Again</Link>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default VerifyOtp;