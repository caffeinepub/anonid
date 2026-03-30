import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Copy,
  Fingerprint,
  Loader2,
  Lock,
  Shield,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";

interface Props {
  onJoin: () => void;
  isJoining: boolean;
  userCount: bigint;
  onIILogin: () => void;
  isIILoggingIn: boolean;
}

function BrowserFrame({
  children,
  title = "AnonID",
}: { children: React.ReactNode; title?: string }) {
  return (
    <div className="browser-shadow rounded-xl overflow-hidden bg-[#1A2235] border border-white/10">
      {/* Browser chrome */}
      <div className="flex items-center gap-2 px-4 py-3 bg-[#0F1827] border-b border-white/10">
        <div className="flex gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#FF5F57]" />
          <span className="w-3 h-3 rounded-full bg-[#FFBD2E]" />
          <span className="w-3 h-3 rounded-full bg-[#28C840]" />
        </div>
        <div className="flex-1 flex justify-center">
          <span className="text-white/30 text-xs font-mono bg-white/5 rounded px-3 py-1">
            {title}
          </span>
        </div>
      </div>
      {children}
    </div>
  );
}

export default function LandingPage({
  onJoin,
  isJoining,
  userCount,
  onIILogin,
  isIILoggingIn,
}: Props) {
  return (
    <div className="min-h-screen bg-background font-sans">
      {/* Nav */}
      <header className="hero-bg sticky top-0 z-50 border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg btn-blue-gradient flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-bold text-xl tracking-tight">
              AnonID
            </span>
          </div>
          <nav
            className="hidden md:flex items-center gap-8"
            aria-label="Main navigation"
          >
            <a
              href="#how-it-works"
              className="text-white/60 hover:text-white text-sm transition-colors"
              data-ocid="nav.link"
            >
              How it Works
            </a>
            <a
              href="#features"
              className="text-white/60 hover:text-white text-sm transition-colors"
              data-ocid="nav.link"
            >
              Features
            </a>
            <a
              href="#security"
              className="text-white/60 hover:text-white text-sm transition-colors"
              data-ocid="nav.link"
            >
              Security
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Button
              onClick={onIILogin}
              disabled={isIILoggingIn}
              variant="ghost"
              size="sm"
              className="text-white/70 hover:text-white hover:bg-white/10 gap-2 hidden sm:inline-flex"
              data-ocid="nav.secondary_button"
            >
              {isIILoggingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Fingerprint className="w-4 h-4" />
              )}
              Internet Identity
            </Button>
            <Button
              onClick={onJoin}
              disabled={isJoining}
              className="btn-blue-gradient text-white border-0 rounded-full px-5 h-9 text-sm font-semibold hover:opacity-90 transition-opacity"
              data-ocid="nav.primary_button"
            >
              {isJoining ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              Join Instantly
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section
        className="hero-bg hero-dots relative overflow-hidden"
        id="how-it-works"
      >
        <div className="max-w-4xl mx-auto px-6 pt-24 pb-32 text-center">
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <div className="inline-flex items-center gap-2 bg-white/10 rounded-full px-4 py-1.5 text-white/70 text-xs font-medium tracking-widest uppercase mb-8 border border-white/15">
              <span className="w-1.5 h-1.5 rounded-full bg-success inline-block" />
              {userCount > BigInt(0)
                ? `${userCount.toString()} users joined`
                : "No sign-up required"}
            </div>
            <h1
              className="text-white font-extrabold leading-tight mb-6"
              style={{ fontSize: "clamp(40px, 7vw, 72px)" }}
            >
              Anonymity,{" "}
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage: "linear-gradient(135deg, #2F80FF, #60A5FA)",
                }}
              >
                Instantly.
              </span>
            </h1>
            <p className="text-[#B7C0CC] text-lg md:text-xl mb-10 max-w-2xl mx-auto leading-relaxed">
              No email. No phone. No passwords. Just a unique anonymous ID
              that's yours forever — generated in seconds, stored nowhere but
              here.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button
                onClick={onJoin}
                disabled={isJoining}
                size="lg"
                className="btn-blue-gradient text-white border-0 rounded-full px-8 h-14 text-base font-semibold hover:opacity-90 transition-opacity shadow-lg shadow-blue-500/25 inline-flex items-center gap-2"
                data-ocid="hero.primary_button"
              >
                {isJoining ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    Join Instantly & Secure Your ID
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </Button>

              <div className="flex items-center gap-4">
                <span className="text-white/30 text-sm hidden sm:block">
                  or
                </span>
                <Button
                  onClick={onIILogin}
                  disabled={isIILoggingIn}
                  size="lg"
                  variant="outline"
                  className="bg-transparent border-white/30 text-white hover:bg-white/10 hover:border-white/50 rounded-full px-8 h-14 text-base font-semibold transition-all inline-flex items-center gap-2"
                  data-ocid="hero.secondary_button"
                >
                  {isIILoggingIn ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Fingerprint className="w-5 h-5" />
                  )}
                  Login with Internet Identity
                </Button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Curved divider */}
        <div
          className="absolute bottom-0 left-0 right-0 h-20 bg-background"
          style={{ clipPath: "ellipse(70% 100% at 50% 100%)" }}
        />
      </section>

      {/* Preview section */}
      <section className="bg-background py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Your ID, Your Identity
            </h2>
            <p className="text-muted-foreground text-lg">
              A unique phone-number-style ID — always yours, no registration
              needed.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* ID Card preview */}
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
            >
              <BrowserFrame title="anonid.app — Your ID">
                <div className="p-6">
                  {/* Teal header strip */}
                  <div className="teal-frame rounded-lg p-3 mb-4 flex items-center justify-between">
                    <span className="text-white/80 text-xs font-semibold tracking-widest uppercase">
                      Secure ID
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-success" />
                      <span className="text-white/70 text-xs">Active</span>
                    </div>
                  </div>
                  {/* White card */}
                  <div className="bg-white rounded-xl p-6 text-center card-shadow">
                    <p className="text-[#6B7280] text-xs font-semibold tracking-[0.2em] uppercase mb-3">
                      Your Secure Anonymous ID
                    </p>
                    <p
                      className="text-[#101418] font-bold mb-4"
                      style={{
                        fontSize: "clamp(32px, 5vw, 48px)",
                        letterSpacing: "-0.02em",
                      }}
                    >
                      +777 432 8901
                    </p>
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 text-sm text-primary border border-primary/30 rounded-full px-4 py-1.5 hover:bg-primary/5 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy ID
                    </button>
                  </div>
                </div>
              </BrowserFrame>
            </motion.div>

            {/* Dashboard preview */}
            <motion.div
              initial={{ opacity: 0, x: 24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: 0.1 }}
            >
              <BrowserFrame title="anonid.app — Dashboard">
                <div className="p-6">
                  <p className="text-white/50 text-xs font-semibold tracking-widest uppercase mb-4">
                    Your Dashboard
                  </p>
                  <div className="grid grid-cols-1 gap-3">
                    {/* Status card */}
                    <div className="bg-white rounded-xl p-4 card-shadow flex items-center justify-between">
                      <div>
                        <p className="text-[#6B7280] text-xs font-semibold tracking-[0.15em] uppercase mb-1">
                          Status
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-success" />
                          <span className="text-[#101418] font-bold text-lg">
                            ONLINE
                          </span>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-full bg-success/10 flex items-center justify-center">
                        <Shield className="w-5 h-5 text-success" />
                      </div>
                    </div>
                    {/* ID card */}
                    <div className="bg-white rounded-xl p-4 card-shadow">
                      <p className="text-[#6B7280] text-xs font-semibold tracking-[0.15em] uppercase mb-1">
                        Anonymous ID
                      </p>
                      <p
                        className="text-[#101418] font-bold text-xl"
                        style={{ letterSpacing: "-0.01em" }}
                      >
                        +777 432 8901
                      </p>
                    </div>
                    {/* Date card */}
                    <div className="bg-white rounded-xl p-4 card-shadow">
                      <p className="text-[#6B7280] text-xs font-semibold tracking-[0.15em] uppercase mb-1">
                        Joined
                      </p>
                      <p className="text-[#101418] font-bold text-base">
                        March 30, 2026
                      </p>
                    </div>
                  </div>
                </div>
              </BrowserFrame>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="bg-background pb-24 px-6" id="features">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Why AnonID?
            </h2>
            <p className="text-muted-foreground text-lg">
              Built for privacy-first users who value simplicity.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                icon: Zap,
                title: "Instant Access",
                desc: "Join in under a second. No forms, no waiting, no verification. Click once and you're in.",
                color: "#2F80FF",
                bg: "bg-blue-50",
              },
              {
                icon: Shield,
                title: "Zero Data",
                desc: "We collect zero personal information. No email, no phone, no IP logs. Just your anonymous ID.",
                color: "#2B6F7A",
                bg: "bg-teal-50",
              },
              {
                icon: Lock,
                title: "Persistent ID",
                desc: "Your ID is stored locally and yours forever. Return anytime without re-registering.",
                color: "#22C55E",
                bg: "bg-green-50",
              },
            ].map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="bg-white rounded-2xl p-8 card-shadow"
                data-ocid="features.card"
              >
                <div
                  className={`w-12 h-12 rounded-xl ${f.bg} flex items-center justify-center mb-5`}
                >
                  <f.icon className="w-6 h-6" style={{ color: f.color }} />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-3">
                  {f.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  {f.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Security CTA */}
      <section className="hero-bg hero-dots py-24 px-6" id="security">
        <div className="max-w-2xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-white font-bold text-3xl md:text-4xl mb-4">
              Ready to go anonymous?
            </h2>
            <p className="text-[#B7C0CC] mb-8 text-lg">
              Join thousands of users who chose privacy over convenience.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button
                onClick={onJoin}
                disabled={isJoining}
                size="lg"
                className="btn-blue-gradient text-white border-0 rounded-full px-8 h-14 text-base font-semibold hover:opacity-90 transition-opacity"
                data-ocid="cta.primary_button"
              >
                {isJoining ? (
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                ) : null}
                Get Your ID Now
              </Button>
              <Button
                onClick={onIILogin}
                disabled={isIILoggingIn}
                size="lg"
                variant="outline"
                className="bg-transparent border-white/30 text-white hover:bg-white/10 hover:border-white/50 rounded-full px-8 h-14 text-base font-semibold transition-all inline-flex items-center gap-2"
                data-ocid="cta.secondary_button"
              >
                {isIILoggingIn ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Fingerprint className="w-5 h-5" />
                )}
                Internet Identity
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer-bg py-12 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-lg btn-blue-gradient flex items-center justify-center">
                  <Shield className="w-3.5 h-3.5 text-white" />
                </div>
                <span className="text-white font-bold">AnonID</span>
              </div>
              <p className="text-white/40 text-sm leading-relaxed">
                Privacy-first anonymous identity system. No personal data. Ever.
              </p>
            </div>
            <div>
              <h4 className="text-white/70 text-xs font-semibold tracking-widest uppercase mb-4">
                Product
              </h4>
              <ul className="space-y-2">
                {["How it Works", "Features", "Security"].map((l) => (
                  <li key={l}>
                    <a
                      href="/#"
                      className="text-white/40 hover:text-white/70 text-sm transition-colors"
                    >
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-white/70 text-xs font-semibold tracking-widest uppercase mb-4">
                Legal
              </h4>
              <ul className="space-y-2">
                {["Privacy Policy", "Terms", "Cookie Policy"].map((l) => (
                  <li key={l}>
                    <a
                      href="/#"
                      className="text-white/40 hover:text-white/70 text-sm transition-colors"
                    >
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-white/70 text-xs font-semibold tracking-widest uppercase mb-4">
                Company
              </h4>
              <ul className="space-y-2">
                {["About", "Blog", "Contact"].map((l) => (
                  <li key={l}>
                    <a
                      href="/#"
                      className="text-white/40 hover:text-white/70 text-sm transition-colors"
                    >
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-white/30 text-sm">
              &copy; {new Date().getFullYear()} AnonID. All rights reserved.
            </p>
            <p className="text-white/30 text-sm">
              Built with ❤️ using{" "}
              <a
                href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(typeof window !== "undefined" ? window.location.hostname : "")}`}
                className="text-white/50 hover:text-white/70 transition-colors"
                target="_blank"
                rel="noopener noreferrer"
              >
                caffeine.ai
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
