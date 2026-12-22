import * as React from "npm:react@18.3.1";
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from "npm:@react-email/components@0.0.22";
import { render } from "npm:@react-email/render@1.0.1";
import { brand } from "./brand.ts";

/**
 * The one verified sender. Empty until a domain is verified in Resend: every
 * send then returns SENDER_NOT_CONFIGURED without calling the provider, so a
 * misconfigured deployment can never send from an unverified address.
 */
export const SENDER = brand.sender;

const text = { fontSize: "15px", lineHeight: "1.5", color: brand.colors.text, margin: "0 0 12px" };

interface LayoutProps {
  preview: string;
  heading: string;
  children: React.ReactNode;
  footer: string;
}

const Layout = ({ preview, heading, children, footer }: LayoutProps) => (
  <Html lang="en">
    <Head />
    <Preview>{preview}</Preview>
    <Body style={{ backgroundColor: brand.colors.page, fontFamily: brand.fonts.body, margin: "0", padding: "24px 0" }}>
      <Container style={{ maxWidth: "600px", margin: "0 auto", padding: "32px 24px", backgroundColor: brand.colors.card,
                          border: `1px solid ${brand.colors.border}`, borderRadius: "8px" }}>
        <Text style={{ ...text, margin: "0 0 24px", fontFamily: brand.fonts.heading, fontSize: "18px", fontWeight: "700" }}>
          {brand.name}
        </Text>
        <Heading style={{ margin: "0 0 16px", fontFamily: brand.fonts.heading, fontSize: "24px", color: brand.colors.text }}>
          {heading}
        </Heading>
        {children}
        <Section style={{ borderTop: `1px solid ${brand.colors.border}`, marginTop: "24px" }}>
          <Text style={{ fontSize: "12px", lineHeight: "1.5", color: brand.colors.muted, margin: "12px 0 0" }}>
            {footer}
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
);

const Button = ({ href, label }: { href: string; label: string }) => (
  <Section style={{ margin: "24px 0" }}>
    <a href={href} style={{ display: "inline-block", backgroundColor: brand.colors.primary, color: brand.colors.primaryText,
                            fontSize: "15px", fontWeight: "600", padding: "12px 24px", borderRadius: "6px",
                            textDecoration: "none" }}>{label}</a>
  </Section>
);

export interface WelcomeProps { name: string }
const Welcome = ({ name }: WelcomeProps) => (
  <Layout preview={`Welcome to ${brand.name}`} heading={`Welcome, ${name}`}
    footer={`You are receiving this because you created a ${brand.name} account.`}>
    <Text style={text}>Your account is ready. You can start a private chat, make an encrypted call, or create a group.</Text>
    <Button href={brand.url} label="Open Mesta Chat" />
  </Layout>
);

export interface VerifyProps { name: string; actionUrl: string }
const Verify = ({ name, actionUrl }: VerifyProps) => (
  <Layout preview="Confirm your email address" heading="Confirm your email"
    footer={`You are receiving this because someone signed up for ${brand.name} with this address.`}>
    <Text style={text}>Hi {name}, confirm your email address to finish setting up your account.</Text>
    <Button href={actionUrl} label="Confirm email" />
    <Text style={{ ...text, fontSize: "13px", color: brand.colors.muted }}>
      If the button does not work, open this link: {actionUrl}
    </Text>
  </Layout>
);

export interface ResetProps { name: string; actionUrl: string }
const Reset = ({ name, actionUrl }: ResetProps) => (
  <Layout preview="Reset your password" heading="Reset your password"
    footer={`You are receiving this because a password reset was requested for your ${brand.name} account.`}>
    <Text style={text}>Hi {name}, use the button below to choose a new password. The link expires shortly.</Text>
    <Button href={actionUrl} label="Reset password" />
    <Text style={{ ...text, fontSize: "13px", color: brand.colors.muted }}>
      If you did not ask for this, you can ignore this email — your password stays the same.
    </Text>
  </Layout>
);

export interface SecurityProps { name: string; event: string; when: string; device: string }
const Security = ({ name, event, when, device }: SecurityProps) => (
  <Layout preview="Security alert" heading="Security alert"
    footer={`You are receiving this because a security event happened on your ${brand.name} account.`}>
    <Text style={text}>Hi {name}, we noticed the following on your account:</Text>
    <Section style={{ backgroundColor: brand.colors.tint, borderRadius: "8px", padding: "4px 16px" }}>
      <Text style={text}>{event}</Text>
      <Text style={{ ...text, margin: "0 0 12px", fontSize: "13px", color: brand.colors.muted }}>{when} · {device}</Text>
    </Section>
    <Text style={text}>If this was not you, change your password and sign out other devices.</Text>
  </Layout>
);

export interface ContactProps { name: string; message: string }
const Contact = ({ name, message }: ContactProps) => (
  <Layout preview="We received your message" heading="Message received"
    footer={`You are receiving this because you sent a message through the ${brand.name} contact form.`}>
    <Text style={text}>Hi {name}, thank you for getting in touch. We will reply soon.</Text>
    <Section style={{ backgroundColor: brand.colors.tint, borderRadius: "8px", padding: "4px 16px" }}>
      <Text style={text}>{message}</Text>
    </Section>
  </Layout>
);

export interface SupportProps { name: string; reference: string; summary: string }
const Support = ({ name, reference, summary }: SupportProps) => (
  <Layout preview="Support request received" heading="Support request received"
    footer={`You are receiving this because you opened a support request with ${brand.name}.`}>
    <Text style={text}>Hi {name}, we have your request and will follow up by email.</Text>
    <Section style={{ backgroundColor: brand.colors.tint, borderRadius: "8px", padding: "4px 16px" }}>
      <Text style={{ ...text, fontSize: "13px", color: brand.colors.muted }}>Reference {reference}</Text>
      <Text style={text}>{summary}</Text>
    </Section>
  </Layout>
);

export interface TemplateEntry {
  displayName: string;
  subject: (props: Record<string, string>) => string;
  component: (props: any) => React.ReactElement;
  previewData: Record<string, string>;
}

export const TEMPLATES: Record<string, TemplateEntry> = {
  welcome: {
    displayName: "Welcome Email",
    subject: () => `Welcome to ${brand.name}`,
    component: Welcome,
    previewData: { name: "Ada" },
  },
  verification: {
    displayName: "Signup Verification",
    subject: () => `Confirm your ${brand.name} email`,
    component: Verify,
    previewData: { name: "Ada", actionUrl: `${brand.url}/verify` },
  },
  password_reset: {
    displayName: "Password Reset",
    subject: () => `Reset your ${brand.name} password`,
    component: Reset,
    previewData: { name: "Ada", actionUrl: `${brand.url}/reset` },
  },
  security_alert: {
    displayName: "Security Alert",
    subject: () => `Security alert for your ${brand.name} account`,
    component: Security,
    previewData: { name: "Ada", event: "New sign-in", when: "22 Dec 2026, 09:14", device: "Chrome on Windows" },
  },
  contact_receipt: {
    displayName: "Contact Form Receipt",
    subject: () => `We received your message`,
    component: Contact,
    previewData: { name: "Ada", message: "I would like to know more about group calls." },
  },
  support_confirmation: {
    displayName: "Support Confirmation",
    subject: () => `Your ${brand.name} support request`,
    component: Support,
    previewData: { name: "Ada", reference: "SUP-1042", summary: "Cannot upload a video in a group chat." },
  },
};

export async function renderEmail(key: string, props: Record<string, string>) {
  const entry = TEMPLATES[key];
  if (!entry) throw new Error("UNKNOWN_TEMPLATE");
  const html = await render(entry.component(props));
  const plain = await render(entry.component(props), { plainText: true });
  return { subject: entry.subject(props), html, text: plain };
}
