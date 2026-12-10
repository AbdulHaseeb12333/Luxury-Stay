import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router';
import { Crown, Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import styles from '../../styles/Auth.module.css';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login } = useAuth();

  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [credentials, setCredentials] = useState({
    email: location.state?.registeredEmail || '',
    password: '',
  });

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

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
    setLoading(true);

    try {
      const res = await api.post('/auth/login', credentials);
      const { accessToken, user: loggedUser } = res.data;

      login(loggedUser, accessToken);

      const userRole = loggedUser.role ? loggedUser.role.toLowerCase() : 'guest';

      if (
        userRole === 'admin' ||
        userRole === 'manager' ||
        userRole === 'receptionist' ||
        userRole === 'housekeeping' ||
        userRole === 'maintenance'
      ) {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/guest-portal', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {loading && <LuxuryLoader message="Signing You In..." />}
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
              Welcome Back to <span>Royal</span> Hospitality
            </h1>

            <p className={styles.showcaseTagline}>
              Reservations &amp; Operations Portal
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
                    <Link to="/login" className={styles.modeTabActive}>Sign In</Link>
                    <Link to="/register" className={styles.modeTab}>Create Account</Link>
                  </div>

                  <h2 className={styles.cardHeading}>Sign In</h2>
                  <p className={styles.cardSub}>Access your LuxuryStay account</p>

                  {error && <div className={styles.errorBanner}>{error}</div>}

                  <form onSubmit={handleSubmit}>
                    <div className={styles.fieldGroup}>
                      <label>Email Address</label>
                      <div className={styles.fieldControl}>
                        <span className={styles.fieldIcon}><Mail size={14} /></span>
                        <input
                          type="email"
                          placeholder="name@example.com"
                          required
                          value={credentials.email}
                          onChange={(e) => setCredentials({ ...credentials, email: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>Password</label>
                      <div className={styles.fieldControl}>
                        <span className={styles.fieldIcon}><Lock size={14} /></span>
                        <input
                          type={showPass ? 'text' : 'password'}
                          placeholder="Enter your password"
                          required
                          value={credentials.password}
                          onChange={(e) => setCredentials({ ...credentials, password: e.target.value })}
                        />
                        <button
                          type="button"
                          className={styles.eyeToggle}
                          onClick={() => setShowPass(!showPass)}
                        >
                          {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    <div className={styles.forgotLinkRow}>
                      <Link to="/forgot-password" className={styles.forgotLink}>
                        Forgot Password?
                      </Link>
                    </div>

                    <button type="submit" className={styles.submitBtn}>
                      Sign In <ArrowRight size={16} />
                    </button>
                  </form>

                  <p className={styles.bottomPrompt}>
                    New to LuxuryStay? <Link to="/register">Create an Account</Link>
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

export default Login;