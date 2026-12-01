import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import AuroraBankLogo from '../components/AuroraBankLogo';
import SupportChatWidget from '../components/SupportChatWidget';
import '../App.css';

const paymentMethods = ['Cash App', 'Venmo', 'PayPal'];

function OtherPaymentMethodsPage() {
  const [selectedMethod, setSelectedMethod] = useState('');
  const [supportChatOpen, setSupportChatOpen] = useState(false);

  const handleSelectMethod = (method) => {
    setSelectedMethod(method);
    setSupportChatOpen(true);
  };

  const initialMessage = selectedMethod
    ? `I'd like to make a payment using ${selectedMethod}.`
    : '';

  return (
    <div className="min-h-screen bg-[#eef2f7] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <AuroraBankLogo />
            <span className="font-bold text-[#0a2540]">Aurora Bank</span>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-[#0b5cab] hover:bg-[#e8f0fa]"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            Back to dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <section className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0b5cab]">Payment options</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0a2540] sm:text-3xl">
            Other methods of payment
          </h1>
          <p className="mt-2 text-sm text-slate-600">Choose a method to open customer service chat.</p>
        </section>

        <section className="grid gap-4 sm:grid-cols-3" aria-label="Other payment methods">
          {paymentMethods.map((method) => (
            <button
              key={method}
              type="button"
              onClick={() => handleSelectMethod(method)}
              className="inline-flex min-h-24 items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-lg font-bold text-[#0a2540] shadow-sm transition hover:border-[#0b5cab] hover:bg-[#e8f0fa] focus:outline-none focus:ring-2 focus:ring-[#0b5cab]/40 focus:ring-offset-2"
              aria-label={`Choose ${method} and open customer service chat`}
            >
              <MessageCircle size={17} aria-hidden="true" />
              {method}
            </button>
          ))}
        </section>
      </main>

      <SupportChatWidget
        isOpen={supportChatOpen}
        onOpen={() => setSupportChatOpen(true)}
        onClose={() => setSupportChatOpen(false)}
        initialMessage={initialMessage}
      />
    </div>
  );
}

export default OtherPaymentMethodsPage;
