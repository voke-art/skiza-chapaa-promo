import { useState, useEffect, useCallback } from 'react'


export default function Home() {

const NAMES = [
  "Otieno", "Kamau", "Wanjiku", "Achieng", "Mutua",
  "Njeri", "Kiptoo", "Wanjala", "Omondi", "Chebet",
  "Mwangi", "Atieno", "Kariuki", "Cheruiyot", "Wairimu"
];

const FEED_MESSAGES = [
  "🔴 10 users joined",
  "💰 Mwangi earned KSh 2,000",
  "📲 Activation successful",
  "🔥 VIP slot claimed"
];

const AMOUNTS = [1000, 2000, 5000, 10000, 20000];

interface EarnItem {
  id: number;
  name: string;
  phone: string;
  timeAgo: string;
  amount: number;
  isNew?: boolean;
}

  // Timer state
  const [days, setDays] = useState('00');
  const [hours, setHours] = useState('00');
  const [mins, setMins] = useState('00');
  const [secs, setSecs] = useState('00');

  // Feed state
  const [feedMessage, setFeedMessage] = useState('🔴 Loading live activity...');

  // Earn list state
  const [earnList, setEarnList] = useState<EarnItem[]>([]);
  const [animatingIds, setAnimatingIds] = useState<number[]>([])

  // Modal states
  const [isBlurred, setIsBlurred] = useState(false);
  const [showVerifyPopup, setShowVerifyPopup] = useState(false);
  const [verifyText, setVerifyText] = useState('Connecting...');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showStep2Modal, setShowStep2Modal] = useState(false);
  const [showRetryPopup, setShowRetryPopup] = useState(false);
  const [showSessionPopup, setShowSessionPopup] = useState(false);

  // Retry state
  const [retryCount, setRetryCount] = useState(0);
  const [retryCountdown, setRetryCountdown] = useState(0);
  const [retryMessage, setRetryMessage] = useState('');
  const [loanAmount, setLoanAmount] = useState(0);
  const [phone, setPhone] = useState('');


  const isValidSafaricom = (number: string) => {
  return /^(?:\+254|254|0)?(7\d{8}|1\d{8})$/.test(number)
}
  const randomPhone = () => {
    const lastTwo = Math.floor(10 + Math.random() * 90);
    return `07*****${lastTwo}`;
  };

  const randomAmount = () => AMOUNTS[Math.floor(Math.random() * AMOUNTS.length)];
  const randomName = () => NAMES[Math.floor(Math.random() * NAMES.length)];
  const timeAgo = () => `${Math.floor(Math.random() * 20) + 1}s ago`;

  const createEarnItem = (id: number, isNew = false): EarnItem => ({
    id,
    name: randomName(),
    phone: randomPhone(),
    timeAgo: timeAgo(),
    amount: randomAmount(),
    isNew
  });

  // Initialize earn list
  useEffect(() => {
    const initialItems: EarnItem[] = [
      { id: 1, name: 'Dorothy', phone: '07*****16', timeAgo: '2s ago', amount: 10000 },
      { id: 2, name: 'Kamau', phone: '07*****90', timeAgo: '5s ago', amount: 10000 },
      { id: 3, name: 'Dorothy', phone: '07*****66', timeAgo: '8s ago', amount: 20000 },
      { id: 4, name: 'Mary', phone: '07*****75', timeAgo: '11s ago', amount: 10000 },
      { id: 5, name: 'Wanja', phone: '07*****55', timeAgo: '14s ago', amount: 20000 },
    ];
    setEarnList(initialItems);
  }, []);

  // Timer logic
useEffect(() => {
  const now = new Date().getTime()

  // Always reset to 24 hours on refresh
  const expiry = now + 24 * 60 * 60 * 1000
  localStorage.setItem('expiryTime', expiry.toString())

  const updateTimer = () => {
    const current = new Date().getTime()
    const distance = expiry - current

    if (distance <= 0) {
      // reset again after expiry
      const newExpiry = new Date().getTime() + 24 * 60 * 60 * 1000
      localStorage.setItem('expiryTime', newExpiry.toString())
      return
    }

    const d = Math.floor(distance / (1000 * 60 * 60 * 24))
    const h = Math.floor((distance / (1000 * 60 * 60)) % 24)
    const m = Math.floor((distance / (1000 * 60)) % 60)
    const s = Math.floor((distance / 1000) % 60)

    setDays(String(d).padStart(2, '0'))
    setHours(String(h).padStart(2, '0'))
    setMins(String(m).padStart(2, '0'))
    setSecs(String(s).padStart(2, '0'))
  }

  updateTimer()
  const interval = setInterval(updateTimer, 1000)

  return () => clearInterval(interval)
}, [])
  // Feed rotation
  useEffect(() => {
    const interval = setInterval(() => {
      setFeedMessage(FEED_MESSAGES[Math.floor(Math.random() * FEED_MESSAGES.length)]);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Earn list updates
useEffect(() => {
  let itemId = 6

  const interval = setInterval(() => {
    const newItem = createEarnItem(itemId++, true)

    setAnimatingIds(prev => [...prev, newItem.id])

    setEarnList(prev => {
      const updated = [newItem, ...prev]
      if (updated.length > 6) updated.pop()
      return updated
    })

    setTimeout(() => {
      setAnimatingIds(prev =>
        prev.filter(id => id !== newItem.id)
      )
    }, 600)

  }, 2500)

  return () => clearInterval(interval)
}, [])

  // Focus detection for return from dialer
  useEffect(() => {
    const handleFocus = () => {
      if (sessionStorage.getItem('sessionEnded') === 'true') return;

      if (sessionStorage.getItem('ussdPending') === 'true') {
        sessionStorage.removeItem('ussdPending');

        setTimeout(() => {
          const state = sessionStorage.getItem('flowState');

          if (state === 'success' || state === 'dialing') {
            goStep2();
          } else if (sessionStorage.getItem('isRetry') === 'true') {
            retryClaim();
          }
        }, 800);
      }
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [retryCount]);

  const startVerification = (_action: 'copy' | 'dial') => {
    setShowVerifyPopup(true);
    setIsBlurred(true);

    const steps = [
      "Connecting to Safaricom...",
      "Checking subscription...",
      "Verifying account...",
      "Finalizing request..."
    ];

    let i = 0;
    const runStep = () => {
      if (i < steps.length) {
        setVerifyText(steps[i]);
        i++;
        setTimeout(runStep, 600 + Math.random() * 500);
      } else {
        showCompletion();
      }
    };
    runStep();
  };

  const showCompletion = () => {
    setVerifyText('✅ Verification complete');
    const delay = 3000 + Math.random() * 3000;

    setTimeout(() => {
      setShowVerifyPopup(false);
      setIsBlurred(false);
      showSuccess();
    }, delay);
  };

  const showSuccess = () => {
    setShowSuccessModal(true);
    setIsBlurred(true);
  };

  const checkEligibility = () => {
    sessionStorage.setItem('ussdPending', 'true');
    sessionStorage.setItem('flowState', 'dialing');
    window.location.href = 'tel:%23%23811%23456%23';
  };

  const goStep2 = useCallback(() => {
    setShowSuccessModal(false);
    setShowRetryPopup(false);
    setShowStep2Modal(true);
    setIsBlurred(true);

    let savedAmount = sessionStorage.getItem('loanAmount');
    if (!savedAmount) {
      const amounts = [2000, 5000, 10000, 20000];
      savedAmount = String(amounts[Math.floor(Math.random() * amounts.length)]);
      sessionStorage.setItem('loanAmount', savedAmount);
    }
    setLoanAmount(Number(savedAmount));
  }, []);

  const startClaim = () => {
    sessionStorage.setItem('ussdPending', 'true');
    sessionStorage.setItem('isRetry', 'true');
    sessionStorage.setItem('flowState', 'retry');
    window.location.href = 'tel:%23%23811%2339%23';
  };

  const retryClaim = useCallback(() => {
    setShowStep2Modal(false);
    setShowRetryPopup(true);
    setIsBlurred(true);

    if (retryCount === 0) {
      setRetryMessage('⚠️ You did not complete subscription. Please try again.');
    } else if (retryCount === 1) {
      setRetryMessage('⏳ Still processing... please dial again to confirm.');
    }

    setRetryCountdown(5);
  }, [retryCount]);

  // Retry countdown
  useEffect(() => {
    if (retryCountdown > 0) {
      const timer = setTimeout(() => setRetryCountdown(retryCountdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [retryCountdown]);

  const retryDial = () => {
    setShowRetryPopup(false);
    const newCount = retryCount + 1;
    setRetryCount(newCount);

    sessionStorage.setItem('ussdPending', 'true');
    sessionStorage.setItem('isRetry', 'true');

    if (newCount === 1) {
      window.location.href = 'tel:%23%23811%239372517%23';
    } else {
      showSessionExpired();
    }
  };

  const showSessionExpired = () => {
    setShowRetryPopup(false);
    setShowSessionPopup(true);
    setIsBlurred(true);
    sessionStorage.setItem('sessionEnded', 'true');
  };

  const exitSession = () => {
    setShowSessionPopup(false);
    setIsBlurred(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    closeAll();

    sessionStorage.removeItem('ussdPending');
    sessionStorage.removeItem('isRetry');
    sessionStorage.removeItem('loanAmount');
    sessionStorage.removeItem('sessionEnded');
  };

  const closeAll = () => {
    setShowStep2Modal(false);
    setShowSuccessModal(false);
    setShowRetryPopup(false);
    setShowVerifyPopup(false);
    setIsBlurred(false);

    sessionStorage.removeItem('loanAmount');
    sessionStorage.removeItem('isRetry');
    sessionStorage.removeItem('flowState');
    sessionStorage.removeItem('ussdPending');

    setRetryCount(0);
  };

  return (
    <>
      {/* MAIN CONTENT */}
      <div className={`pt-[15px] flex justify-center ${isBlurred ? 'blur-content' : ''}`}>
        <div className="w-[360px] p-5">
          {/* LOGO HEADER */}
          <div className="fixed top-0 left-0 w-full flex justify-center items-center z-[1000] rounded-[22px] py-3"
            style={{ background: 'linear-gradient(135deg, #039826d9, #bbcbbe, #ff9203e3)', boxShadow: '0 2px 10px rgba(0,0,0,0.2)' }}>
            <a href="/">
              <img
                src="/images/skiza-logo.png"
               alt="Skiza Logo"
              className="h-[65px] w-auto block active:scale-[0.98]"
            />
            </a>
          </div>

          {/* TITLE */}
          <div className="text-center text-[26px] font-extrabold my-3"
            style={{ background: 'linear-gradient(to right, #1db954, #f79308)', WebkitBackgroundClip: 'text', color: 'transparent' }}>
            Skiza Chapaa Promo
          </div>

          {/* LIVE FEED */}
          <div className="bg-black/5 p-3 rounded-xl text-xs mb-3">
            {feedMessage}
          </div>

          {/* TIMER */}
          <div className="rounded-[22px] p-3 text-white text-center"
            style={{ background: 'linear-gradient(135deg, #ff2d2d, #ff8c00, #ffb703)', boxShadow: '0 10px 25px rgba(255, 100, 0, 0.35)' }}>
            <div>⚡ Offer Expires Soon!</div>

            <div className="flex justify-between mt-4">
              {[
                { value: days, label: 'Days' },
                { value: hours, label: 'Hours' },
                { value: mins, label: 'Mins' },
                { value: secs, label: 'Secs' }
              ].map((item, i) => (
                <div key={i} className="bg-white/25 backdrop-blur-md rounded-[14px] p-3 w-[45px]">
                  <h2 className="m-0 text-xl font-bold">{item.value}</h2>
                  <p className="m-0 text-xs">{item.label}</p>
                </div>
              ))}
            </div>

            <div className="mt-3 text-sm">🔥 Limited time only! Don't miss out</div>
          </div>

          {/* STEP CARD */}
          <div className="bg-[#f5f5f5] rounded-[22px] p-6 mt-6 border-[3px] border-[#b9e4c5]"
            style={{ boxShadow: '0 6px 15px rgba(0,0,0,0.08)' }}>
            <div className="flex justify-center items-center mb-5">
              <div className="w-[30px] h-[30px] rounded-full bg-[#16a34a] text-white flex items-center justify-center font-bold">1</div>
              <div className="w-[30px] h-1 bg-[#ccc]"></div>
              <div className="w-[30px] h-[30px] rounded-full bg-[#ccc] flex items-center justify-center font-bold">2</div>
              <div className="w-[30px] h-1 bg-[#ccc]"></div>
              <div className="w-[30px] h-[30px] rounded-full bg-[#ccc] flex items-center justify-center font-bold">3</div>
            </div>

            <div className="rounded-[22px] p-6 text-center text-white"
              style={{ background: 'linear-gradient(180deg, #0db14b, #047b30)' }}>
              <div>Enter phone and Dial to apply:</div>

          
          <input
            type="tel"
              placeholder="Enter Safaricom Number"
                value={phone}
               onChange={(e) => {
            let value = e.target.value.replace(/[^\d+]/g, '')
          setPhone(value)
            }}

            className="w-full p-4 rounded-[14px] mt-3 text-base bg-white text-black border border-gray-300 outline-none focus:ring-2 focus:ring-green-500"
           style={{
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.15)',
      }}
      />

              <button
                onClick={() => {
                  if (!isValidSafaricom(phone)) {
                    alert('Enter a valid Safaricom number')
                   return
                 }

                     startVerification('dial')
                  }}
                className="w-full p-4 rounded-[14px] border-none mt-3 text-base cursor-pointer bg-[#03bb47] text-white font-bold"
                style={{ boxShadow: '0 4px 10px rgba(0,0,0,0.2)' }}>
                📞 Dial USSD
              </button>
            </div>
          </div>

          {/* EARN BOX */}
          <div className="w-[310px] mx-auto mt-10 bg-[#c2dad6] rounded-[20px] p-3 border-[3px] border-[#9dc894]"
            style={{ boxShadow: '0 5px 20px rgba(0,0,0,0.8)' }}>
            <h2 className="text-center mb-3 text-sm">🎉 People Earning Now</h2>

            <div className="max-h-[350px] overflow-hidden flex flex-col gap-3">
              {earnList.map(item => (
                <div
                  key={item.id}
                  className="flex justify-between items-center p-3 rounded-[15px] border-l-[6px] border-l-green-600 text-[11px] transition-all duration-400"
                  style={{
                    background: 'linear-gradient(to right, #e6f4ea, #f2f2e6)',
                    transform: animatingIds.includes(item.id)
                 ? 'translateY(-10px) scale(0.98)'
                 : 'translateY(0) scale(1)',
                 opacity: animatingIds.includes(item.id) ? 0.6 : 1,
                 transition: 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)'
                  }}>
                  <div>
                    <strong>{item.name}</strong><br />
                    <small>{item.phone} • {item.timeAgo}</small>
                  </div>
                  <span className="text-green-600 font-bold">+{item.amount.toLocaleString()} KES</span>
                </div>
              ))}
            </div>

            <p className="text-center mt-4 text-[#0a6ff2] text-[10px]">✔ Live withdrawals from active members</p>
          </div>
        </div>
      </div>

      {/* SUCCESS MODAL */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/60 flex justify-center items-center z-50">
          <div className="bg-white p-6 rounded-[18px] w-[300px] text-center animate-[pop_0.3s_ease]">
            <h2 className="text-lg font-bold">💰 Skiza Loan</h2>
            <p className="text-sm text-gray-600">Instant approval ready</p>
            <h3 className="my-4 text-lg">from KES 5,000 - KES 50,000</h3>
            <button
              onClick={checkEligibility}
              className="w-full p-3 border-none rounded-xl bg-[#0ac63c] text-white font-bold cursor-pointer">
              Check Eligibility
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 MODAL */}
      {showStep2Modal && (
        <div className="fixed inset-0 bg-black/60 flex justify-center items-center z-50">
          <div className="bg-white p-6 rounded-[18px] w-[300px] text-center animate-[pop_0.3s_ease]">
            <h2 className="text-lg font-bold">🎉 Success</h2>
            <p className="text-sm text-gray-600">You are eligible for:</p>
            <h3 className="my-4 text-xl text-green-600 font-bold">KSh {loanAmount.toLocaleString()}</h3>
            <button
              onClick={startClaim}
              className="w-full p-3 border-none rounded-xl bg-[#0ac63c] text-white font-bold cursor-pointer">
              Claim
            </button>
          </div>
        </div>
      )}

      {/* VERIFY POPUP */}
      {showVerifyPopup && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-md flex items-center justify-center z-[999]">
          <div className="w-[320px] bg-white rounded-[18px] p-6 text-center"
            style={{ boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
            <div className="text-lg text-[#00A651] font-bold">Verifying...</div>
            <div className="text-xs text-gray-600 mb-4">{verifyText}</div>
            <div className="spinner"></div>
          </div>
        </div>
      )}

      {/* RETRY POPUP */}
      {showRetryPopup && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-md flex items-center justify-center z-[999]">
          <div className="w-[320px] bg-white rounded-[18px] p-5 text-center"
            style={{ boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
            <div className="text-lg text-[#00A651] font-bold">⚠️ Action Required</div>
            <div className="text-xs text-gray-600 mb-4">{retryMessage}</div>
            <button
              disabled={retryCountdown > 0}
              onClick={retryCountdown === 0 && retryCount < 3 ? retryDial : undefined}
              className="bg-[#00A651] text-white border-none p-3 w-full rounded-xl text-sm font-semibold cursor-pointer transition-all disabled:opacity-60 disabled:cursor-not-allowed hover:enabled:scale-[1.03]"
              style={{ boxShadow: retryCountdown === 0 ? '0 4px 12px rgba(0,166,81,0.5)' : 'none' }}>
              {retryCountdown > 0 ? `Retry in ${retryCountdown}s` : retryCount >= 3 ? 'Limit reached' : 'Retry'}
            </button>
          </div>
        </div>
      )}

      {/* SESSION EXPIRED POPUP */}
      {showSessionPopup && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-md flex items-center justify-center z-[999]">
          <div className="w-[320px] bg-white rounded-[18px] p-5 text-center"
            style={{ boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}>
            <div className="text-lg text-[#00A651] font-bold">⚠️ Session Expired</div>
            <div className="text-xs text-gray-600 mb-4">Please try again later.</div>
            <button
              onClick={exitSession}
              className="bg-[#00A651] text-white border-none p-3 w-full rounded-xl text-sm font-semibold cursor-pointer transition-all hover:scale-[1.03]"
              style={{ boxShadow: '0 4px 12px rgba(0,166,81,0.5)' }}>
              OK
            </button>
          </div>
        </div>
      )}
    </>
  );
}
