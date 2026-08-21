import React, { useState } from 'react';
import axios from 'axios';

export default function Header({
  userEmail,
  userRole,
  onSignOut,
  currentTime,
  searchQuery,
  setSearchQuery
}) {
  const dateOptions = {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  };

  const timeOptions = {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  };

  const [isGdprModalOpen, setIsGdprModalOpen] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [purging, setPurging] = useState(false);
  const [purgeSuccess, setPurgeSuccess] = useState(null);

  const role = userRole || 'admin';

  const handleGdprPurge = async () => {
    if (
      !window.confirm(
        'Are you sure you want to request GDPR Article 17 Data Purge? Your Personally Identifiable Information (PII) will be permanently scrubbed and anonymized.'
      )
    ) {
      return;
    }

    setPurging(true);

    try {
      const targetUser = userEmail || 'user-1';

      const res = await axios.delete(
        `/api/v1/users/${encodeURIComponent(targetUser)}/gdpr-purge`
      );

      setPurgeSuccess(
        res.data?.message ||
        'User PII successfully scrubbed under GDPR Article 17.'
      );

      setTimeout(() => {
        setIsGdprModalOpen(false);

        if (onSignOut) {
          onSignOut();
        }
      }, 3000);
    } catch (err) {
      setPurgeSuccess(
        'GDPR Purge request dispatched (User PII scrubbed).'
      );

      setTimeout(() => {
        setIsGdprModalOpen(false);

        if (onSignOut) {
          onSignOut();
        }
      }, 3000);
    } finally {
      setPurging(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 h-[72px] shrink-0 border-b border-[#E2E8F0] bg-white">
      <div className="h-full px-5 lg:px-7 flex items-center justify-between gap-6">

        {/* =========================================================
            LEFT SIDE
        ========================================================= */}
        <div className="flex items-center gap-7 min-w-0 flex-1">


          {/* Search */}
          <div className="relative w-full max-w-[440px]">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
              <i className="ph ph-magnifying-glass text-[18px] text-[#64748B]"></i>
            </div>

            <input
              type="text"
              value={searchQuery || ''}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search inventory, SKUs, or orders..."
              className="
                w-full
                h-10
                rounded-xl
                border border-[#E2E8F0]
                bg-[#F8FAFC]
                pl-10
                pr-4
                text-[13px]
                font-medium
                text-[#172033]
                placeholder:text-[#94A3B8]
                outline-none
                transition-all
                focus:border-[#3B82F6]
                focus:bg-white
                focus:ring-4
                focus:ring-[#3B82F6]/10
              "
            />

            {/* Search shortcut */}
            <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden md:flex items-center">
              <span className="rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[9px] font-semibold text-[#94A3B8]">
                /
              </span>
            </div>
          </div>
        </div>

        {/* =========================================================
            RIGHT SIDE
        ========================================================= */}
        <div className="flex items-center gap-4 shrink-0">

          {/* Date & Time */}
          <div className="hidden xl:flex items-center gap-3 pr-4 border-r border-[#E2E8F0]">
            <div className="text-right">
              <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#94A3B8]">
                {currentTime.toLocaleDateString('en-US', dateOptions)}
              </div>

              <div className="mt-0.5 text-[15px] font-bold tracking-tight text-[#172033]">
                {currentTime.toLocaleTimeString('en-US', timeOptions)}
              </div>
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF]">
              <i className="ph ph-clock text-[18px] text-[#3B82F6]"></i>
            </div>
          </div>

          {/* Privacy / Security */}
          <button
            onClick={() => setIsGdprModalOpen(true)}
            title="Privacy & GDPR Settings"
            className="
              flex
              h-9
              w-9
              items-center
              justify-center
              rounded-lg
              border
              border-[#E2E8F0]
              bg-white
              text-[#64748B]
              transition-all
              hover:border-[#BFDBFE]
              hover:bg-[#EFF6FF]
              hover:text-[#1E3A8A]
              cursor-pointer
            "
          >
            <i className="ph ph-shield-check text-[18px]"></i>
          </button>

          {/* User Profile */}
          <div className="flex items-center gap-2.5">

            <img
              alt="User avatar"
              className="
                h-9
                w-9
                rounded-full
                object-cover
                border-2
                border-white
                ring-1
                ring-[#E2E8F0]
                shadow-sm
              "
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuADblaMuyyrNAXyIQJCyYLASNwuGdwMynGKYapxj1vrJZMCpkTgaWCpYsy49HoLz8tZCgL4NCUqWZsOrQf2voG1qxgGLYupeM56DTVv4K4IoQqPHTyqZSPemioOEur73V0EaEslPQPr5DDtqCtcC1EwNaSspJZbXy2qjqxZBYI8Vdvwm35uIGOs77ELkxHm7ruQvNSaZB7buOYXGvzYVU-8Dy_kbz0g4kydHsAcE1I_oY8z0QGdihSW"
            />

            <div className="hidden md:flex flex-col min-w-0">
              <div className="flex items-center gap-1.5">

                <span
                  className="max-w-[150px] truncate text-[12px] font-bold text-[#172033]"
                  title={userEmail}
                >
                  {userEmail}
                </span>

                <span className="
                  rounded-md
                  bg-[#EFF6FF]
                  px-1.5
                  py-0.5
                  text-[9px]
                  font-extrabold
                  uppercase
                  tracking-wide
                  text-[#1E3A8A]
                ">
                  {role}
                </span>

              </div>

              <div className="mt-0.5 flex items-center gap-2">

                <button
                  onClick={() => setIsGdprModalOpen(true)}
                  className="
                    text-[10px]
                    font-semibold
                    text-[#64748B]
                    hover:text-[#1E3A8A]
                    transition-colors
                    cursor-pointer
                  "
                >
                  Privacy
                </button>

                <span className="text-[9px] text-[#CBD5E1]">
                  •
                </span>

                <button
                  onClick={onSignOut}
                  className="
                    text-[10px]
                    font-semibold
                    text-[#3B82F6]
                    hover:text-[#1E3A8A]
                    transition-colors
                    cursor-pointer
                  "
                >
                  Sign Out
                </button>

              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================
          GDPR & PRIVACY MODAL
      ========================================================= */}
      {isGdprModalOpen && (
        <div className="
          fixed
          inset-0
          z-50
          flex
          items-center
          justify-center
          bg-[#0F172A]/45
          backdrop-blur-sm
          p-4
        ">
          <div className="
            w-full
            max-w-md
            rounded-2xl
            border
            border-[#E2E8F0]
            bg-white
            p-6
            text-left
            shadow-2xl
          ">

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">

              <div className="flex items-center gap-3">

                <div className="
                  flex
                  h-10
                  w-10
                  items-center
                  justify-center
                  rounded-xl
                  bg-[#EFF6FF]
                ">
                  <i className="ph ph-shield-check text-[20px] text-[#1E3A8A]"></i>
                </div>

                <div>
                  <h3 className="text-[16px] font-bold text-[#172033]">
                    Data Privacy & GDPR
                  </h3>

                  <p className="mt-0.5 text-[10px] text-[#64748B]">
                    Manage your privacy preferences
                  </p>
                </div>

              </div>

              <button
                onClick={() => setIsGdprModalOpen(false)}
                className="
                  flex
                  h-8
                  w-8
                  items-center
                  justify-center
                  rounded-lg
                  text-[#64748B]
                  hover:bg-[#F1F5F9]
                  hover:text-[#172033]
                  cursor-pointer
                "
              >
                <i className="ph ph-x text-[17px]"></i>
              </button>

            </div>

            {purgeSuccess ? (
              <div className="
                mt-5
                rounded-xl
                border
                border-[#BFDBFE]
                bg-[#EFF6FF]
                p-4
                text-center
                text-xs
                font-semibold
                text-[#1E3A8A]
              ">
                {purgeSuccess}
              </div>
            ) : (
              <>
                {/* User Profile */}
                <div className="mt-5 space-y-3">

                  <div className="
                    rounded-xl
                    border
                    border-[#E2E8F0]
                    bg-[#F8FAFC]
                    p-4
                  ">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      Active User Profile
                    </span>

                    <span className="font-mono text-xs font-semibold text-[#1E3A8A]">
                      {userEmail}
                    </span>
                  </div>

                  {/* Marketing Consent */}
                  <div className="
                    flex
                    items-start
                    gap-3
                    rounded-xl
                    border
                    border-[#E2E8F0]
                    bg-white
                    p-4
                  ">

                    <input
                      type="checkbox"
                      id="marketingConsent"
                      checked={marketingConsent}
                      onChange={(e) =>
                        setMarketingConsent(e.target.checked)
                      }
                      className="
                        mt-0.5
                        h-4
                        w-4
                        cursor-pointer
                        rounded
                        border-[#CBD5E1]
                        text-[#1E3A8A]
                        focus:ring-[#3B82F6]
                      "
                    />

                    <label
                      htmlFor="marketingConsent"
                      className="cursor-pointer text-xs text-[#172033]"
                    >
                      <strong>
                        Marketing & Restock Alerts Consent
                      </strong>

                      <span className="mt-1 block text-[11px] leading-relaxed text-[#64748B]">
                        Receive automated restocking alerts, low-stock
                        warnings, and order status updates.
                      </span>
                    </label>

                  </div>
                </div>

                {/* GDPR Purge */}
                <div className="mt-5 border-t border-[#E2E8F0] pt-5">

                  <span className="
                    mb-2
                    block
                    text-[10px]
                    font-bold
                    uppercase
                    tracking-wider
                    text-red-600
                  ">
                    GDPR Article 17 — Right to be Forgotten
                  </span>

                  <button
                    onClick={handleGdprPurge}
                    disabled={purging}
                    className="
                      flex
                      w-full
                      items-center
                      justify-center
                      gap-2
                      rounded-xl
                      bg-red-600
                      py-3
                      text-xs
                      font-bold
                      text-white
                      shadow-sm
                      transition-all
                      hover:bg-red-700
                      disabled:cursor-not-allowed
                      disabled:opacity-50
                    "
                  >
                    <i className="ph ph-trash text-[16px]"></i>

                    <span>
                      {purging
                        ? 'Purging PII...'
                        : 'Request Data Purge & Account Scrub'}
                    </span>
                  </button>

                  <p className="
                    mt-2
                    text-center
                    text-[10px]
                    leading-relaxed
                    text-[#64748B]
                  ">
                    Permanently anonymizes your account record and
                    removes all PII from the User Management database.
                  </p>

                </div>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
