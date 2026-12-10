import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Crown,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  ShieldCheck,
  Clock,
  RefreshCw,
  AlertCircle,
  MailCheck,
} from 'lucide-react';
import api from '../../services/api';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import styles from '../../styles/Auth.module.css';

const ForgotPassword = () => {
  const navigate = useNavigate();

  // Step 1: Enter Email | Step 2: Verify 6-digit OTP | Step 3: Set New Password
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [resetToken, setResetToken] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  const [expirySec, setExpirySec] = useState(120);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [loaderState, setLoaderState] = useState({
    active: false,
    variant: 'loading',
    message: '',
  });

  const inputRefs = useRef([]);

  // 2-minute OTP countdown (active on Step 2)
  useEffect(() => {
    if (step !== 2 || expirySec <= 0) return;
    const timer = setInterval(() => {
      setExpirySec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, expirySec]);

  // 60-second resend cooldown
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

  // Password Strength Checks (Step 3)
  const passwordChecks = {
    length: newPassword.length >= 8,
    uppercase: /[A-Z]/.test(newPassword),
    number: /[0-9]/.test(newPassword),
    special: /[@$!%*?&#]/.test(newPassword),
  };
  const strengthScore = Object.values(passwordChecks).filter(Boolean).length;

  const getSegmentClass = (index) => {
    if (strengthScore <= index) return styles.barSegment;
    if (strengthScore === 1) return `${styles.barSegment} ${styles.barWeak}`;
    if (strengthScore === 2) return `${styles.barSegment} ${styles.barFair}`;
    if (strengthScore === 3) return `${styles.barSegment} ${styles.barGood}`;
    return `${styles.barSegment} ${styles.barStrong}`;
  };

  // STEP 1: Request Reset OTP
  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    setLoaderState({
      active: true,
      variant: 'loading',
      message: 'Dispatching Reset OTP...',
    });

    try {
      const res = await api.post('/auth/forgot-password', { email });
      setLoaderState({ active: false, variant: 'loading', message: '' });
      setDigits(['', '', '', '', '', '']);
      setExpirySec(res.data?.expiresInSeconds || 120);
      setCooldownSec(res.data?.cooldownSeconds || 60);
      setInfoMsg(res.data?.message || '6-digit reset OTP sent to your email.');
      setStep(2);
    } catch (err) {
      setLoaderState({ active: false, variant: 'loading', message: '' });
      if (err.response?.data?.cooldownSeconds) {
        setCooldownSec(err.response.data.cooldownSeconds);
      }
      setError(err.response?.data?.message || 'Failed to send reset OTP');
    }
  };

  // OTP Box Handlers (Step 2)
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
      inputRefs.current[Math.min(5, chars.length)]?.focus();
      return;
    }

    const updated = [...digits];
    updated[index] = clean;
    setDigits(updated);
    if (index < 5) inputRefs.current[index + 1]?.focus();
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
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  // STEP 2: Verify Reset OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');

    const code = digits.join('');
    if (code.length !== 6) {
      setError('Please enter the complete 6-digit reset code.');
      return;
    }

    if (expirySec <= 0) {
      setError('Reset OTP expired. Please click "Resend OTP" to get a new code.');
      return;
    }

    setLoaderState({
      active: true,
      variant: 'loading',
      message: 'Verifying Reset Code...',
    });

    try {
      const res = await api.post('/auth/verify-reset-otp', { email, otp: code });
      setLoaderState({ active: false, variant: 'loading', message: '' });
      setResetToken(res.data.resetToken);
      setInfoMsg(res.data.message || 'Identity verified! Create a new strong password.');
      setStep(3);
    } catch (err) {
      setLoaderState({ active: false, variant: 'loading', message: '' });
      if (err.response?.data?.expired) {
        setExpirySec(0);
      }
      setError(err.response?.data?.message || 'OTP verification failed');
    }
  };

  // Resend Reset OTP
  const handleResendOtp = async () => {
    if (cooldownSec > 0 || resending) return;
    setError('');
    setResending(true);

    try {
      const res = await api.post('/auth/forgot-password', { email });
      setDigits(['', '', '', '', '', '']);
      setExpirySec(res.data?.expiresInSeconds || 120);
      setCooldownSec(res.data?.cooldownSeconds || 60);
      setInfoMsg(res.data?.message || 'Fresh 6-digit OTP sent to your email.');
      inputRefs.current[0]?.focus();
    } catch (err) {
      if (err.response?.data?.cooldownSeconds) {
        setCooldownSec(err.response.data.cooldownSeconds);
      }
      setError(err.response?.data?.message || 'Could not resend reset OTP');
    } finally {
      setResending(false);
    }
  };

  // STEP 3: Save New Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');

    if (strengthScore < 4) {
      setError('Password must be 8+ chars with 1 uppercase, 1 number & 1 special symbol (@$!%*?&#).');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setLoaderState({
      active: true,
      variant: 'loading',
      message: 'Updating Account Password...',
    });

    try {
      await api.post('/auth/reset-password', {
        email,
        resetToken,
        newPassword,
      });

      setLoaderState({
        active: true,
        variant: 'success',
        message: 'Password Updated! Redirecting to Sign In...',
      });

      setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: { registeredEmail: email },
        });
      }, 1500);
    } catch (err) {
      setLoaderState({ active: false, variant: 'loading', message: '' });
      setError(err.response?.data?.message || 'Password reset failed');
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
              Account <span>Credential</span> Recovery
            </h1>

            <p className={styles.showcaseTagline}>
              Verified OTP Authentication &amp; Encrypted Reset
            </p>
          </div>

          {/* Right 3-Step Glass Card */}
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
                    <span>Step {step} of 3 • Security Recovery</span>
                    <span className={styles.vipLine}></span>
                  </div>

                  {/* Step Progress Pills */}
                  <div className={styles.stepIndicatorRow}>
                    <span className={`${styles.stepPill} ${step >= 1 ? styles.stepPillActive : ''}`} />
                    <span className={`${styles.stepPill} ${step >= 2 ? styles.stepPillActive : ''}`} />
                    <span className={`${styles.stepPill} ${step >= 3 ? styles.stepPillActive : ''}`} />
                  </div>

                  <div className={styles.otpIconBadge}>
                    {step === 2 ? (
                      <ShieldCheck size={24} color="#DCA442" />
                    ) : (
                      <KeyRound size={24} color="#DCA442" />
                    )}
                  </div>

                  {error && <div className={styles.errorBanner}>{error}</div>}

                  {/* ==================== STEP 1: EMAIL INPUT ==================== */}
                  {step === 1 && (
                    <>
                      <h2 className={styles.cardHeading} style={{ textAlign: 'center' }}>
                        Forgot Password
                      </h2>
                      <p className={styles.cardSub} style={{ textAlign: 'center' }}>
                        Enter your registered email to receive a 6-digit verification code
                      </p>

                      <form onSubmit={handleSendOtp}>
                        <div className={styles.fieldGroup}>
                          <label>Registered Email Address</label>
                          <div className={styles.fieldControl}>
                            <span className={styles.fieldIcon}><Mail size={14} /></span>
                            <input
                              type="email"
                              placeholder="name@example.com"
                              required
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                            />
                          </div>
                        </div>

                        <button type="submit" className={styles.submitBtn}>
                          Send Verification OTP <ArrowRight size={16} />
                        </button>
                      </form>
                    </>
                  )}

                  {/* ==================== STEP 2: OTP VERIFICATION ==================== */}
                  {step === 2 && (
                    <>
                      <h2 className={styles.cardHeading} style={{ textAlign: 'center' }}>
                        Verify Reset Code
                      </h2>
                      <p className={styles.cardSub} style={{ textAlign: 'center' }}>
                        Code sent to <strong style={{ color: '#DCA442' }}>{email}</strong>
                      </p>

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

                      <form onSubmit={handleVerifyOtp}>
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
                          Verify Code <ArrowRight size={16} />
                        </button>
                      </form>

                      <div className={styles.resendRow}>
                        <span>Didn&apos;t receive code?</span>
                        <button
                          type="button"
                          className={styles.resendBtn}
                          disabled={cooldownSec > 0 || resending}
                          onClick={handleResendOtp}
                        >
                          <RefreshCw size={13} className={resending ? styles.spinSlow : ''} />
                          {cooldownSec > 0
                            ? `Resend in ${cooldownSec}s`
                            : resending
                            ? 'Sending...'
                            : 'Resend OTP'}
                        </button>
                      </div>
                    </>
                  )}

                  {/* ==================== STEP 3: NEW PASSWORD ==================== */}
                  {step === 3 && (
                    <>
                      <h2 className={styles.cardHeading} style={{ textAlign: 'center' }}>
                        Create New Password
                      </h2>
                      <p className={styles.cardSub} style={{ textAlign: 'center' }}>
                        Set a strong new password for <strong style={{ color: '#DCA442' }}>{email}</strong>
                      </p>

                      {infoMsg && !error && (
                        <div className={styles.infoBanner}>
                          <ShieldCheck size={15} />
                          <span>{infoMsg}</span>
                        </div>
                      )}

                      <form onSubmit={handleResetPassword}>
                        <div className={styles.fieldGroup}>
                          <label>New Password</label>
                          <div className={styles.fieldControl}>
                            <span className={styles.fieldIcon}><Lock size={14} /></span>
                            <input
                              type={showPass ? 'text' : 'password'}
                              placeholder="Enter strong new password"
                              required
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                            />
                            <button
                              type="button"
                              className={styles.eyeToggle}
                              onClick={() => setShowPass(!showPass)}
                            >
                              {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                          </div>

                          {newPassword.length > 0 && (
                            <div className={styles.strengthWrapper}>
                              <div className={styles.strengthBars}>
                                <div className={getSegmentClass(0)}></div>
                                <div className={getSegmentClass(1)}></div>
                                <div className={getSegmentClass(2)}></div>
                                <div className={getSegmentClass(3)}></div>
                              </div>
                              <div className={styles.rulesRow}>
                                <span className={passwordChecks.length ? styles.ruleValid : styles.rulePending}>
                                  ✓ 8+ Chars
                                </span>
                                <span className={passwordChecks.uppercase ? styles.ruleValid : styles.rulePending}>
                                  ✓ Uppercase
                                </span>
                                <span className={passwordChecks.number ? styles.ruleValid : styles.rulePending}>
                                  ✓ Number
                                </span>
                                <span className={passwordChecks.special ? styles.ruleValid : styles.rulePending}>
                                  ✓ Symbol (@$!%*?&#)
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className={styles.fieldGroup}>
                          <label>Confirm New Password</label>
                          <div className={styles.fieldControl}>
                            <span className={styles.fieldIcon}><Lock size={14} /></span>
                            <input
                              type={showConfirmPass ? 'text' : 'password'}
                              placeholder="Re-enter new password"
                              required
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                            />
                            <button
                              type="button"
                              className={styles.eyeToggle}
                              onClick={() => setShowConfirmPass(!showConfirmPass)}
                            >
                              {showConfirmPass ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                          </div>
                        </div>

                        <button type="submit" className={styles.submitBtn}>
                          Update Password <ArrowRight size={16} />
                        </button>
                      </form>
                    </>
                  )}

                  <p className={styles.bottomPrompt}>
                    <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <ArrowLeft size={13} /> Back to Sign In
                    </Link>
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

export default ForgotPassword;