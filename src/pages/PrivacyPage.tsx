import { Link } from 'react-router-dom';
import { ArrowLeft, Database, Eye, FileText, Lock, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

const SECTIONS = [
  {
    icon: Mail,
    title: 'What we collect',
    body: [
      'An email address, used only to verify that you own the account and to send password recovery codes.',
      'A username you choose, which is your only public identity on Mesta.',
      'A password, stored by Supabase Auth as a salted hash. We never see or store your plaintext password.',
      'Encrypted message payloads, encrypted media and the metadata needed to deliver them (sender, conversation, timestamp, delivery state).',
      'Security events such as sign-in attempts, verification events and administrative actions.',
    ],
  },
  {
    icon: Eye,
    title: 'What we never do with your email',
    body: [
      'We never display your email address on your profile or in any conversation.',
      'We never let anyone search for you by email address. Discovery is username-only.',
      'We never use your email as a messaging identifier or share it with other users.',
      'We never sell, rent or trade personal data, and we do not build advertising profiles.',
    ],
  },
  {
    icon: Lock,
    title: 'How messages are protected',
    body: [
      'Messages, media and voice notes are encrypted on your device with AES-GCM 256 before they are uploaded.',
      'Conversation keys are wrapped per device using ECDH P-256 and HKDF, and the private half never leaves your browser.',
      'Mesta stores ciphertext only. We cannot read your conversations, and neither can platform administrators.',
      'Calls use WebRTC with DTLS-SRTP encryption between participants.',
    ],
  },
  {
    icon: Database,
    title: 'Retention',
    body: [
      'Encrypted messages are retained until they are delivered and acknowledged, or until you delete them.',
      'Disappearing messages are purged from the server after their timer expires.',
      'Movements (stories) expire automatically after 24 hours.',
      'Verification codes expire after 10 minutes and are stored only as hashes.',
      'Security and audit logs are retained for platform integrity and abuse investigation.',
    ],
  },
  {
    icon: FileText,
    title: 'Disclosure and legal process',
    body: [
      'We disclose account information only when legally required through valid legal process, or where an applicable emergency obligation requires it.',
      'Because message content is end-to-end encrypted, we cannot produce plaintext conversations even under compulsion.',
      'We do not promise absolute confidentiality against lawful disclosure. Where permitted, we will tell you about a request before responding.',
      'Every administrative access to a private email address is written to an immutable audit log.',
    ],
  },
  {
    icon: Trash2,
    title: 'Deletion and your controls',
    body: [
      'You can request account deletion from Settings. Requests are reviewed and processed by the platform team.',
      'Deleting a message removes the ciphertext from the server for everyone in the conversation.',
      'You can rotate your conversation keys at any time, which makes previously wrapped keys unusable for new messages.',
      'You can clear this device’s encryption identity from Settings, which removes the private key from this browser.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center gap-3 px-5 md:px-8">
          <Button variant="ghost" size="icon" asChild aria-label="Back to Mesta">
            <Link to="/">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <Link to="/" className="font-serif text-lg font-bold tracking-tight">
            Mesta
          </Link>
          <span className="ml-auto text-xs text-muted-foreground">Privacy Policy</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-5 py-12 md:px-8 md:py-16">
        <p className="ed-meta">Legal</p>
        <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-balance md:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-4 max-w-prose text-sm leading-relaxed text-muted-foreground text-pretty">
          Mesta is built so that the platform knows as little about you as possible. This page explains
          exactly what we collect, why we collect it, how long we keep it, and when we are legally
          obliged to disclose it.
        </p>
        <p className="mt-2 text-xs text-muted-foreground">Last updated 16 December 2026</p>

        <div className="sig-masthead-rule mt-8" />

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {SECTIONS.map((section) => (
            <section key={section.title} className="ed-card min-w-0 p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                  <section.icon className="h-4 w-4" />
                </span>
                <h2 className="min-w-0 font-serif text-lg font-bold text-balance">{section.title}</h2>
              </div>
              <ul className="mt-4 space-y-3">
                {section.body.map((line) => (
                  <li key={line} className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
                    <span className="text-pretty">{line}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="mt-10 rounded-lg border border-border bg-muted/40 p-6">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-accent" />
            <h2 className="font-serif text-lg font-bold">Transparency</h2>
          </div>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground text-pretty">
            Administrative access to private account data is logged with the administrator, the target
            account, the action and a timestamp. These records cannot be edited or deleted from the
            application. If you believe your data has been accessed improperly, contact the platform
            administrator and reference the audit log.
          </p>
        </section>

        <div className="mt-10 flex flex-col gap-3 md:flex-row">
          <Button asChild className="h-11">
            <Link to="/register">Create an account</Link>
          </Button>
          <Button variant="outline" asChild className="h-11">
            <Link to="/login">Back to sign in</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
