import { useState } from 'react';
import { createOrder, verifyPayment } from '../api';
import { useAuth } from '../auth/AuthContext';

function SubscriptionModal() {
  const { user, refreshToken } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubscribe = async () => {
    setLoading(true);
    setError('');
    
    try {
      // 1. Ask backend to create Razorpay Order
      const orderDetails = await createOrder();
      
      // 2. Initialize Razorpay Checkout
      const options = {
        key: orderDetails.keyId,
        amount: orderDetails.amount,
        currency: orderDetails.currency,
        name: "StreamFlix Premium",
        description: "1 Month Unlimited Streaming",
        order_id: orderDetails.orderId,
        handler: async function (response) {
          try {
            // 3. Send payment proof to backend for verification
            const verifyData = {
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
            };
            
            const verifyRes = await verifyPayment(verifyData);
            if (verifyRes.status === 'success') {
              // Refresh the token so AuthContext knows we are ACTIVE
              refreshToken(verifyRes.token);
            }
          } catch (err) {
            setError('Payment verification failed. Please contact support.');
          }
        },
        prefill: {
          name: user?.name,
          email: user?.email,
        },
        theme: {
          color: "#E50914" // Netflix Red
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response) {
        setError(response.error.description);
      });
      rzp.open();

    } catch (err) {
      setError('Could not initialize payment. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="subscription-modal-overlay">
      <div className="subscription-modal">
        <h2 className="subscription-title">Unlock Premium</h2>
        <p className="subscription-desc">
          You need an active subscription to watch this content. 
          Upgrade now to get unlimited streaming in 1080p!
        </p>
        
        <div className="subscription-price-tag">
          <h3>₹999</h3>
          <span>/ month</span>
        </div>

        {error && <div className="subscription-error">{error}</div>}

        <button 
          className="subscription-btn" 
          onClick={handleSubscribe}
          disabled={loading}
        >
          {loading ? 'Loading...' : 'Upgrade Now'}
        </button>
      </div>
    </div>
  );
}

export default SubscriptionModal;
