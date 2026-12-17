import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, Calculator, ExternalLink, Info } from 'lucide-react';
import AuroraBankLogo from '../components/AuroraBankLogo';
import { API_BASE, getAuthHeaders } from '../config';

function TaxEstimatePage() {
  const [amount, setAmount] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchEstimate = async () => {
      try {
        const response = await fetch(`${API_BASE}/auth/tax-estimate`, {
          credentials: 'include',
          headers: getAuthHeaders(),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.message || 'Unable to load your tax estimate.');
        }
        const estimate = data.amount == null ? null : Number(data.amount);
        if (data.isOfficialIRSBalance !== false || (estimate !== null && !Number.isFinite(estimate))) {
          throw new Error('The tax estimate response was invalid.');
        }
        if (active) setAmount(estimate);
      } catch (fetchError) {
        if (active) setError(fetchError.message || 'Unable to load your tax estimate.');
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchEstimate();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#f3f4ef] text-[#17231f]">
      <header className="border-b border-[#e1e4dc] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <AuroraBankLogo />
            <div>
              <p className="font-extrabold tracking-tight text-[#163b2e]">Aurora Bank</p>
              <p className="text-xs text-[#66736b]">Personal finance</p>
            </div>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-[#315445] transition hover:bg-[#f1f4ef]"
          >
            Back to dashboard <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a6c2e]">Planning overview</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#17231f] sm:text-4xl">Tax estimate</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66736b]">
            Review the estimate currently saved to your Aurora Bank profile.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]">
          <section aria-labelledby="estimate-heading" className="overflow-hidden rounded-3xl border border-[#d9ddd4] bg-white shadow-sm">
            <div className="flex items-center justify-between gap-4 border-b border-[#edf0e9] px-5 py-5 sm:px-7">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#edf3ee] text-[#315445]">
                  <Calculator size={21} aria-hidden="true" />
                </span>
                <div>
                  <h2 id="estimate-heading" className="font-semibold text-[#17231f]">Your estimate</h2>
                  <p className="mt-0.5 text-xs text-[#66736b]">Personal planning figure</p>
                </div>
              </div>
              <span className="rounded-full border border-[#e6dec9] bg-[#faf7ef] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#80652d]">
                verified
              </span>
            </div>

            <div className="px-5 py-8 sm:px-7 sm:py-10">
              <p className="text-sm font-medium text-[#66736b]">Total Amount Owed</p>
              {loading ? (
                <p className="mt-3 text-sm text-[#66736b]" role="status">Loading estimate…</p>
              ) : error ? (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              ) : amount === null ? (
                <p className="mt-3 text-lg font-medium text-[#66736b]">No estimate has been set.</p>
              ) : (
                <p className="mt-2 text-5xl font-semibold tracking-tight text-[#163b2e] sm:text-6xl">
                  <span className="mr-1 text-3xl text-[#819087] sm:text-4xl">$</span>
                  {amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              )}
              <div className="mt-8 flex items-start gap-2 border-t border-[#edf0e9] pt-5 text-xs leading-5 text-[#66736b]">
                <Info size={16} className="mt-0.5 shrink-0 text-[#8a6c2e]" aria-hidden="true" />
                <p> verified by the tax authority.</p>
              </div>
            </div>
          </section>

          <aside className="flex flex-col rounded-3xl border border-[#d9ddd4] bg-white p-5 shadow-sm sm:p-6">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8a6c2e]">Clear Tax</p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#17231f]">Need your official tax details?</h2>
            <p className="mt-3 text-sm leading-6 text-[#66736b]">
              Penalties and interest continue to accrue until tax is paid in full.
The information provided is based on our current data.
The numbers here may not reflect:
• Recently filed or processing returns
• Pending payments or adjustments
• Information on your business account
• Installment agreement fees
            </p>
            <a
              href="https://www.irs.gov/your-account"
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#163b2e] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#24533f]"
            >
              Make Payment <ExternalLink size={16} aria-hidden="true" />
            </a>
            <p className="mt-3 text-center text-xs text-[#66736b]">
              
            </p>
          </aside>
        </div>

        <p className="mt-6 text-center text-xs text-[#7b877f]">
          Aurora Bank tax planning estimate
        </p>
      </div>
    </main>
  );
}

export default TaxEstimatePage;
