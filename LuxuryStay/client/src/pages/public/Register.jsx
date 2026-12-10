import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Crown, User, Mail, Phone, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import styles from '../../styles/Auth.module.css';

const Register = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [loaderState, setLoaderState] = useState({
    active: false,
    variant: 'loading',
    message: 'Creating Your Account...',
  });
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    contact: '',
    password: '',
  });

  const passwordChecks = {
    length: formData.password.length >= 8,
    uppercase: /[A-Z]/.test(formData.password),
    number: /[0-9]/.test(formData.password),
    special: /[@$!%*?&#]/.test(formData.password),
  };

  const strengthScore = Object.values(passwordChecks).filter(Boolean).length;

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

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

 const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (strengthScore < 4) {
      setError('Password must be 8+ chars with 1 uppercase, 1 number & 1 special symbol (@$!%*?&#).');
      return;
    }

    setLoaderState({
      active: true,
      variant: 'loading',
      message: 'Creating Your Account...',
    });

    try {
      await api.post('/auth/register', formData);

      setLoaderState({
        active: true,
        variant: 'success',
        message: 'Account Created! Redirecting to Sign In...',
      });

      setTimeout(() => {
        navigate('/login', {
          state: { registeredEmail: formData.email.trim() },
          replace: true,
        });
      }, 900);
    } catch (err) {
      setLoaderState({ active: false, variant: 'loading', message: '' });
      setError(err.response?.data?.message || 'Registration failed');
    }
  };
  const getSegmentClass = (index) => {
    if (strengthScore <= index) return styles.barSegment;
    if (strengthScore === 1) return `${styles.barSegment} ${styles.barWeak}`;
    if (strengthScore === 2) return `${styles.barSegment} ${styles.barFair}`;
    if (strengthScore === 3) return `${styles.barSegment} ${styles.barGood}`;
    return `${styles.barSegment} ${styles.barStrong}`;
  };

  return (
    <>
      {loaderState.active && (
        <LuxuryLoader
          variant={loaderState.variant}
          message={loaderState.message}
        />
      )}
      <div className={styles.authScene}>
        <div className={styles.bgLayer}></div>

        {/* Animated Night Sky Stars & Shooting Stars */}
        <div className={styles.skyCanvas}>
          <div className={styles.starsLayerOne}></div>
          <div className={styles.starsLayerTwo}></div>
          <div className={styles.shootingStarOne}></div>
          <div className={styles.shootingStarTwo}></div>
        </div>

        <div className={styles.ambientGlowOne}></div>
        <div className={styles.ambientGlowTwo}></div>

        <div className={styles.authContainer}>
          {/* Desktop Left Branding */}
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
              Redefining <span>Five-Star</span> Hospitality
            </h1>

            <p className={styles.showcaseTagline}>
              Seamless Suite Reservations &amp; Concierge Access
            </p>
          </div>

          {/* Right Floating Form */}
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
                    <span>LuxuryStay Hospitality</span>
                    <span className={styles.vipLine}></span>
                  </div>

                  <div className={styles.modeTabs}>
                    <Link to="/login" className={styles.modeTab}>Sign In</Link>
                    <Link to="/register" className={styles.modeTabActive}>Create Account</Link>
                  </div>

                  <h2 className={styles.cardHeading}>Create Account</h2>
                  <p className={styles.cardSub}>Register your account to book and manage stays</p>

                  {error && <div className={styles.errorBanner}>{error}</div>}

                  <form onSubmit={handleSubmit}>
                    <div className={styles.formGridTwo}>
                      <div className={styles.fieldGroup}>
                        <label>First Name</label>
                        <div className={styles.fieldControl}>
                          <span className={styles.fieldIcon}><User size={14} /></span>
                          <input
                            type="text"
                            name="firstName"
                            placeholder="John"
                            required
                            value={formData.firstName}
                            onChange={handleChange}
                          />
                        </div>
                      </div>

                      <div className={styles.fieldGroup}>
                        <label>Last Name</label>
                        <div className={styles.fieldControl}>
                          <span className={styles.fieldIcon}><User size={14} /></span>
                          <input
                            type="text"
                            name="lastName"
                            placeholder="Doe"
                            required
                            value={formData.lastName}
                            onChange={handleChange}
                          />
                        </div>
                      </div>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>Email Address</label>
                      <div className={styles.fieldControl}>
                        <span className={styles.fieldIcon}><Mail size={14} /></span>
                        <input
                          type="email"
                          name="email"
                          placeholder="name@example.com"
                          required
                          value={formData.email}
                          onChange={handleChange}
                        />
                      </div>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>Contact Number</label>
                      <div className={styles.fieldControl}>
                        <span className={styles.fieldIcon}><Phone size={14} /></span>
                        <input
                          type="tel"
                          name="contact"
                          placeholder="+92 300 1234567"
                          required
                          value={formData.contact}
                          onChange={handleChange}
                        />
                      </div>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>Password</label>
                      <div className={styles.fieldControl}>
                        <span className={styles.fieldIcon}><Lock size={14} /></span>
                        <input
                          type={showPass ? 'text' : 'password'}
                          name="password"
                          placeholder="Create a strong password"
                          required
                          value={formData.password}
                          onChange={handleChange}
                        />
                        <button
                          type="button"
                          className={styles.eyeToggle}
                          onClick={() => setShowPass(!showPass)}
                        >
                          {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>

                      {formData.password.length > 0 && (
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

                    <button type="submit" className={styles.submitBtn}>
                      Create Account <ArrowRight size={16} />
                    </button>
                  </form>

                  <p className={styles.bottomPrompt}>
                    Already have an account? <Link to="/login">Sign In</Link>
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

export default Register;