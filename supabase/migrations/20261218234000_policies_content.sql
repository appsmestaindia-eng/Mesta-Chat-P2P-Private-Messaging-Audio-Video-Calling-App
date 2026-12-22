-- Fill the 43 seeded policies with real content.
--
-- The seed created the policy records as published drafts with empty bodies, so
-- the public Policies & Legal page rendered "This policy has no content yet".
-- This migration writes the actual text. It does not change status, version or
-- visibility, and it does not claim legal certification.

update public.policies p
set content = v.content,
    description = coalesce(nullif(p.description, ''), v.summary),
    updated_at = now()
from (values
  ('acceptable-use-policy', 'What you may and may not do on Mesta Chat.',
   $t$# What this policy covers
Mesta Chat is a private messaging service. This policy explains what you may and may not do while using it. It applies to messages, media, calls, stories, movements, group chats and your profile.

# What is not allowed
Do not use Mesta Chat to send threats, harassment, sexual content involving minors, content that depicts real violence against a person, or material you do not have the right to share. Do not use it to distribute malware, to run scams, or to coordinate illegal activity.

Do not attempt to break the encryption of another person, to access an account that is not yours, or to interfere with the service for other users.

# What happens when this policy is broken
Reports are reviewed by a human. Depending on severity we may warn you, restrict a feature, suspend the account, or terminate it. Serious cases involving a risk to a person's safety may be reported to the relevant authority where the law requires it.

# Reporting a problem
Use the report option on any message, profile or group. Reports reach the moderation queue and are not visible to the person you reported.$t$),

  ('copyright-policy', 'How we handle copyright complaints.',
   $t$# Your content stays yours
You keep ownership of everything you send on Mesta Chat. We do not claim a licence to your messages beyond what is needed to deliver them to the people you sent them to.

# Reporting infringement
If you believe content on Mesta Chat infringes your copyright, send a notice to our support address with: a description of the work, the location of the infringing content, your contact details, and a statement that you have a good-faith belief the use is unauthorised.

# What we can and cannot do
Messages are end-to-end encrypted. We cannot read them, and we cannot search them for infringing material. We can act on content that is publicly visible, such as a profile photo, a display name, or a story that has been reported to us.

Where a valid notice concerns publicly visible content, we remove it and notify the account holder. Where the content is inside an encrypted conversation, we can only act on the account, not on the message.$t$),

  ('disclaimer-policy', 'The limits of what we promise.',
   $t$# Service provided as-is
Mesta Chat is provided as it is. We work to keep it available and correct, but we do not warrant that it will be uninterrupted, error-free, or that every message will arrive.

# No legal or professional advice
Nothing in the app or on this site is legal, medical, financial or security advice.

# Your responsibility
You are responsible for the device you use, for keeping your password and encryption key safe, and for the people you choose to talk to. If you lose your encryption key, we cannot recover your message history — that is a consequence of end-to-end encryption, not a defect.

# Limitation
To the extent the law allows, we are not liable for indirect or consequential loss arising from your use of the service.$t$),

  ('intellectual-property-policy', 'Ownership of the Mesta Chat brand and software.',
   $t$# Our property
The Mesta Chat name, the Mesta mark, the interface design, and the software that runs the service belong to Mesta. You may not copy, modify, or redistribute them without written permission.

# Your property
You own your messages, your media, and your profile content. We do not use your messages to train models, and we do not sell them.

# Feedback
If you send us a suggestion, we may use it without obligation to you. We will not publish your name alongside it without asking.

# Third-party components
Mesta Chat is built on open-source software. Those components remain under their own licences.$t$),

  ('law-enforcement-request-policy', 'How we respond to legal requests for data.',
   $t$# What we can actually provide
Messages on Mesta Chat are end-to-end encrypted. We do not hold the keys, so we cannot read message content and cannot produce it in response to a request.

What we hold is limited to account data: your email address, username, account creation date, and the technical records needed to operate the service.

# How we handle a request
We require a valid legal request from a competent authority. We review each request for legal validity and scope, and we push back on requests that are overbroad.

Where the law permits, we notify the account holder before disclosing data. Where a gag order prevents notification, we disclose only what the order compels.

# Transparency
We publish the number of requests received and the number complied with, in aggregate, when we are legally able to do so.$t$),

  ('legal-compliance-policy', 'The rules we hold ourselves to.',
   $t$# Our commitments
Mesta Chat operates under the laws that apply to it. We keep records of policy changes, we honour data subject requests where we are able to, and we do not sell personal data.

# What we do not claim
We do not claim certification under any privacy framework, and we do not describe Mesta Chat as legally compliant in every jurisdiction. Privacy law differs by country, and this page is not a substitute for legal advice.

# Changes to policy
When a policy changes materially, we publish a new version. Previous versions remain available so you can see what changed and when.

# Contact
Legal enquiries go to our support address and are routed to the person responsible for the request.$t$),

  ('privacy-policy', 'What we collect, why, and what we cannot see.',
   $t$# What we collect
To run an account we hold your email address, your username, your display name, and the date you joined. If you add a profile photo, we store it.

We record technical data needed to deliver messages: when a message was sent, which conversation it belongs to, and which devices have registered for notifications.

# What we cannot see
Your messages are end-to-end encrypted on your device before they leave it. We store ciphertext. We do not hold the keys, and we cannot read your conversations, your media, or your calls.

Message metadata — who messaged whom and when — is visible to the service because it is required to route the message.

# What we do not do
We do not sell your data. We do not use your messages to train models. We do not build advertising profiles.

# Your choices
You can change your display name and photo, control who sees your online status, delete individual messages, and delete your account. Deleting your account removes your profile and your message history from our storage.

# Secret Chats
Conversations marked as Secret Chats never generate push notifications, in-app alerts, sounds, previews or badges. This suppression is permanent and is not reversed later.$t$),

  ('terms-of-service', 'The agreement between you and Mesta Chat.',
   $t$# Accepting these terms
By creating an account you agree to this policy and to the other policies published on this page. If you do not agree, do not create an account.

# Your account
You need to be old enough to consent to online services in your country, or have a guardian's permission. One account per person. You are responsible for what happens under your account.

# Using the service
Use Mesta Chat lawfully. Do not attempt to break the encryption, to access another person's account, or to disrupt the service. The Acceptable Use Policy sets out the detail.

# Availability
We aim to keep Mesta Chat running, but we do not guarantee uninterrupted service. Features may change or be withdrawn.

# Ending the agreement
You can delete your account at any time. We may suspend or terminate an account that breaks these terms. Where we terminate an account, we tell you why unless doing so would create a risk to another person.

# Changes
When these terms change materially we publish a new version and record the date it takes effect.$t$),

  ('user-agreement', 'The plain-language summary of your agreement with us.',
   $t$# In short
You get a private, encrypted messaging account. We get to run the service. Neither of us gets to abuse the other.

# What you agree to
To provide a working email address, to keep your password safe, to follow the Acceptable Use Policy, and to treat other people on the service with basic respect.

# What we agree to
To encrypt your messages end to end, to not read them, to not sell your data, to tell you when a policy changes, and to give you a way to delete your account and your data.

# What neither of us can do
We cannot recover your messages if you lose your encryption key. You cannot hold us responsible for what another user sends you.

# The formal version
This summary is for clarity. The Terms of Service and the Privacy Policy are the binding documents.$t$),

  ('account-suspension-and-termination-policy', 'When and why an account is restricted.',
   $t$# Warnings and restrictions
Most problems are resolved with a warning. Where a pattern continues, we may restrict a specific feature — for example, the ability to send messages to people who have not added you.

# Suspension
An account is suspended when there is evidence of harassment, threats, spam at scale, impersonation, or content that puts a person at risk. A suspended account cannot sign in. The sign-in screen tells the person that the account is suspended.

# Termination
We terminate an account for serious or repeated violations, or where the law requires it. Termination is permanent.

# Appeal
Every suspension and termination can be appealed through the support address. A human reviews the appeal. We aim to respond within seven days.

# What happens to your data
A terminated account's profile and message history are removed. Records required for legal or safety reasons may be retained for the period the law requires.$t$),

  ('group-administration-policy', 'What group admins can and cannot do.',
   $t$# What an admin can do
A group admin can add and remove members, change the group name and photo, promote other admins, and delete the group.

# What an admin cannot do
An admin cannot read messages sent before they became an admin if they were not a member at the time. An admin cannot read messages in a group they have left. An admin cannot decrypt another member's messages.

# Removing a member
A removed member loses access to new messages. Messages already delivered to their device remain on that device — encryption cannot reach back and delete them.

# Admin accountability
Admins are bound by the same Acceptable Use Policy as everyone else. A group that is used to harass or spam can be restricted regardless of who administers it.$t$),

  ('group-chat-policy', 'How group conversations work.',
   $t$# Membership
Anyone in a group can see the member list and the group name. A group admin controls who joins.

# Encryption
Group messages are encrypted for the members of the group. When a member is removed, they can no longer decrypt new messages, but they keep what was already delivered to their device.

# Size and limits
Groups have a member limit. When the limit is reached, new members cannot be added until someone leaves.

# Leaving
You can leave a group at any time. Leaving removes you from the member list and stops new messages from reaching your device.

# Reports
Any member can report a group. Reports are reviewed by a human.$t$),

  ('media-sharing-policy', 'Photos, video, voice notes and files.',
   $t$# How media is stored
Photos, videos, voice notes and documents are encrypted on your device before upload. We store the encrypted file. We cannot view it.

# Size limits
Files above the direct-transfer limit are sent peer to peer and require both people to be online. Files below the limit are uploaded encrypted and delivered through the service.

# What you should not share
Do not share intimate images of another person without their consent. Do not share content that sexualises a minor. Do not share malware.

# Retention
Media stays available for as long as the message exists. Deleting a message removes the encrypted file from our storage.

# What we cannot do
Because media is encrypted, we cannot scan it, moderate it automatically, or recover it if your key is lost.$t$),

  ('messaging-policy', 'How messages are delivered and stored.',
   $t$# Encryption
Every message is encrypted on the sending device and decrypted on the receiving device. The service stores ciphertext and cannot read it.

# Delivery
Messages are delivered in real time when both people are online. When the recipient is offline, the encrypted message is stored and delivered when they reconnect.

# Deletion
You can delete a message for yourself, or for everyone in the conversation. Deleting for everyone removes the ciphertext from our storage; a copy already delivered to another person's device is outside our control.

# Scheduled messages
You can schedule a message for a future time. A scheduled message is stored encrypted and delivered at the scheduled time. You can cancel it before it is sent.

# What we cannot do
We cannot read, search, or recover your messages. We cannot restore a deleted message.$t$),

  ('service-availability-policy', 'Uptime, maintenance and outages.',
   $t$# What we aim for
We aim to keep Mesta Chat available continuously. We do not publish a formal uptime guarantee.

# Maintenance
Planned maintenance is scheduled outside peak hours where possible. Most changes are deployed without downtime.

# Outages
When the service is unavailable, messages sent during the outage are queued on the sender's device and delivered when the service returns.

# Status
Known incidents are communicated through the app where possible. We do not currently operate a separate public status page.$t$),

  ('stories-and-movements-policy', 'Short-lived posts and location-based movements.',
   $t$# Stories
A story is visible to the people you choose for a limited time. After it expires it is removed from the service.

# Movements
Movements let you share a location-based update with a chosen audience. Location is only shared when you actively create a movement. We do not track your location in the background.

# Audience
You control who sees a story or a movement. Changing the audience does not retroactively hide a story from someone who already saw it.

# Reports
Stories and movements can be reported. Reported content is reviewed by a human.

# Deletion
You can delete a story or movement at any time. Deleting removes it from the service.$t$),

  ('third-party-integration-policy', 'What happens when you connect another service.',
   $t$# What we integrate with
Mesta Chat uses a small number of infrastructure providers to operate: a database and authentication provider, a file storage provider, and a push notification service.

# What they receive
The database provider stores your account record and encrypted message ciphertext. The push provider receives a notification payload that does not contain message content when previews are disabled.

# What we do not do
We do not sell data to third parties. We do not share your messages with advertisers. We do not embed third-party analytics that profile you across sites.

# Your control
You can disable notification previews so that the push provider never receives message text.$t$),

  ('voice-and-video-calling-policy', 'How calls work.',
   $t$# Encryption
Voice and video calls are encrypted in transit. Call signalling passes through the service; the media stream is peer to peer where the network allows it.

# What we record
We do not record calls. We keep a call record showing that a call happened, who was in it, and how long it lasted. We do not keep the audio or video.

# Missed calls
A missed call generates a notification unless the conversation is a Secret Chat, in which case no notification is generated.

# Audio routing
On a phone, an audio call starts on the earpiece and can be switched to the loudspeaker. Video calls use the loudspeaker by default. On some browsers the operating system does not expose the earpiece as a selectable output, and the speaker toggle will not change the route. The app reports this rather than pretending the switch worked.$t$),

  ('backup-and-recovery-policy', 'What can and cannot be recovered.',
   $t$# What is backed up
Account records and encrypted message ciphertext are backed up by our infrastructure provider. Backups are encrypted at rest.

# What cannot be recovered
Your encryption key is not backed up by us. If you lose the key — by clearing browser storage, resetting the device, or losing the device — you cannot decrypt your existing message history. We cannot restore it.

# Account recovery
If you lose access to your email address, account recovery depends on the recovery method you configured. We cannot bypass your password.

# Restoring a device
Signing in on a new device gives you access to new messages. History from before that device was linked is available only if the key is present on that device.$t$),

  ('cookie-policy', 'What we store in your browser.',
   $t$# What we use
Mesta Chat stores a session token so you stay signed in, and a small number of local preferences such as your theme, your wordmark font choice, and whether you have dismissed a prompt.

# What we do not use
We do not use advertising cookies. We do not use third-party tracking cookies. We do not build a cross-site profile.

# Encryption key storage
Your encryption key is stored in your browser's local storage on the device where you signed in. It is not sent to us.

# Clearing storage
Clearing site data signs you out and removes your encryption key from that device. You will need to sign in again, and message history encrypted with the removed key cannot be decrypted on that device.$t$),

  ('data-deletion-policy', 'How to delete your data.',
   $t$# Deleting a message
Delete a single message for yourself, or for everyone in the conversation. Deleting for everyone removes the ciphertext from our storage.

# Deleting your account
Account deletion is available in settings. Deleting your account removes your profile, your message history, your media, and your notification subscriptions.

# What remains
A copy of a message that was already delivered to another person's device remains on that device. We cannot reach it.

Records we are legally required to keep — for example a record of a safety report — may be retained for the period the law requires.

# Timing
Deletion is processed immediately for the active record. Backups roll off on the provider's normal backup cycle.$t$),

  ('data-portability-policy', 'Getting a copy of your data.',
   $t$# What you can export
You can request a copy of your account data: your profile, your username, your email address, and the list of conversations you are part of.

# What we cannot export in readable form
Your messages are encrypted with a key we do not hold. We can give you the ciphertext, but we cannot give you readable message content.

# How to request
Use the support address. We respond within thirty days.

# Format
Exports are provided in a machine-readable format.$t$),

  ('data-retention-policy', 'How long we keep things.',
   $t$# Messages
A message is kept until it is deleted by the sender or the recipient, or until the account is deleted.

# Account records
Your account record is kept while your account exists and is removed when you delete it.

# Notification records
Notification delivery records are kept for thirty days and then expire.

# Backups
Backups roll off on our provider's normal cycle. A deleted record may persist in a backup for a limited period before it is overwritten.

# Legal holds
Where the law requires retention, a specific record may be held longer. We keep such holds narrow.$t$),

  ('metadata-handling-policy', 'What the service can see even though it cannot read your messages.',
   $t$# What metadata is
Metadata is everything around a message: who sent it, who received it, which conversation it belongs to, when it was sent, and how large it is.

# Why we hold it
Metadata is required to route a message to the right person, to show your conversation list, and to deliver notifications.

# What we do not do
We do not sell metadata. We do not use it to build advertising profiles. We do not share it with third parties beyond the infrastructure providers that operate the service.

# Honest limitation
End-to-end encryption protects message content. It does not hide metadata from the service. Anyone who tells you otherwise is describing a different system.$t$),

  ('notification-privacy-policy', 'What a push notification reveals.',
   $t$# What a notification contains
By default a notification shows the sender's name and a short description of the message — for example "sent you a photo". It does not contain the message text unless previews are enabled.

# Turning previews off
You can disable notification previews in settings. With previews off, the notification shows only that you have a new message.

# Lock screen
You can hide notification content on the lock screen. This is on by default.

# Secret Chats
Secret Chats never generate push notifications, in-app notifications, sounds, previews or badges. This suppression is permanent — a suppressed notification is never delivered later.

# Push provider
Notifications are delivered through a push service. That service sees the notification payload. With previews disabled, it does not see message content.$t$),

  ('secret-chats-privacy-policy', 'How Secret Chats differ.',
   $t$# What a Secret Chat is
A Secret Chat is a conversation you mark as hidden. It is removed from your main chat list and requires a second authentication step to open.

# Notification suppression
A Secret Chat never generates a push notification, an in-app notification, a sound, a preview, or a badge. This is enforced on the server, not only in the app.

# Permanent suppression
A suppressed notification is never delivered later. If you unhide the conversation, past messages do not produce retroactive notifications.

# Auto-exit
The Secret Chats area closes automatically after a period of inactivity, and requires authentication to reopen.

# What it does not do
A Secret Chat does not change the encryption of the messages inside it. Messages are encrypted the same way as any other conversation.$t$),

  ('user-consent-policy', 'What you agree to, and when.',
   $t$# Consent at sign-up
Creating an account requires you to accept the Terms of Service and the Privacy Policy. The checkboxes are required; the account cannot be created without them.

# Consent for optional features
Notifications, location sharing in Movements, and profile visibility are opt-in. Turning them on is a choice, and turning them off takes effect immediately.

# Withdrawing consent
You can withdraw consent for an optional feature at any time in settings. Withdrawing consent for the core service means deleting your account.

# Records
We record which policy version you accepted and when. Opening or scrolling a policy is not treated as acceptance — only the explicit checkbox is.$t$),

  ('account-recovery-policy', 'Getting back into your account.',
   $t$# Forgot your password
Use the password recovery link on the sign-in screen. A reset link is sent to the email address on the account.

# Lost access to your email
If you no longer control the email address on the account, we cannot verify that the account is yours. Contact support and we will explain what evidence we can accept.

# Lost your encryption key
We cannot recover your encryption key. If the key is gone, existing message history cannot be decrypted on that device. Signing in again gives you access to new messages.

# What we will never do
We will never ask for your password by email or in chat. Anyone who does is impersonating us.$t$),

  ('account-security-policy', 'Keeping your account safe.',
   $t$# Your password
Use a password you do not use anywhere else. We store passwords hashed; we never store them in readable form.

# Your encryption key
Your encryption key lives on your device. It is never sent to us. If someone obtains it, they can read your messages — treat it like a password.

# Sessions
You can see and revoke active sessions in settings. Revoking a session signs that device out.

# Suspicious activity
If you see a session you do not recognise, revoke it and change your password.

# What we do
We monitor for abuse patterns and we remove notification subscriptions that a push provider reports as permanently invalid.$t$),

  ('device-linking-policy', 'Using Mesta Chat on more than one device.',
   $t$# Signing in on a new device
Signing in on a second device requires your password. Each device registers separately for notifications.

# What each device can see
A newly linked device can read messages from the point it was linked. History from before that point is available only if the encryption key is present on that device.

# Notifications
Each device registers its own notification subscription. A notification is sent to every active device unless you have disabled notifications on that device.

# Revoking a device
Revoking a session in settings signs that device out and removes its notification subscription.$t$),

  ('e2ee-policy', 'How end-to-end encryption works here.',
   $t$# What is encrypted
Message text, photos, videos, voice notes, documents, and scheduled message content are encrypted on the sending device before they leave it.

# Where the key lives
The encryption key is generated on your device and stored in your browser's local storage. It is not sent to our servers.

# What this means
We store ciphertext. We cannot read your messages, and we cannot produce them in response to a request, because we do not hold the key.

# What is not encrypted
Message metadata — sender, recipient, conversation, timestamp, size — is visible to the service because it is required to route the message. Call signalling is visible; the media stream is not.

# Honest limitation
This is end-to-end encryption for message content. It is not a claim that every field in the system is encrypted, and it is not a claim of formal cryptographic audit.$t$),

  ('password-and-authentication-policy', 'How sign-in works.',
   $t$# Passwords
Passwords are hashed by our authentication provider. We never store or transmit them in readable form.

# Sign-in
Sign-in requires your email address or username and your password. Email verification is required before the account is fully active.

# Second factor for sensitive areas
Secret Chats require a second authentication step to open, separate from your normal session.

# Failed attempts
Repeated failed attempts against a protected area trigger a temporary lockout. The lockout is enforced on the server.

# What we will never do
We will never ask for your password by email, in chat, or over a call.$t$),

  ('security-incident-response-policy', 'What happens when something goes wrong.',
   $t$# Detection
We monitor for abuse patterns, failed authentication spikes, and infrastructure errors.

# Response
A confirmed incident is contained first — affected credentials or subscriptions are revoked, and the vulnerable path is closed — then investigated, then documented.

# Notification
If an incident affects your account data, we tell you what happened, what data was involved, and what you should do. Because messages are end-to-end encrypted, a database incident does not expose message content.

# Post-incident
We record what went wrong and what changed as a result.$t$),

  ('session-management-policy', 'Active sessions and sign-out.',
   $t$# What a session is
A session is a signed-in device. Each device has its own session.

# Viewing sessions
Settings lists your active sessions with the device and the last time it was used.

# Revoking
Revoking a session signs that device out immediately and removes its notification subscription.

# Expiry
Sessions expire after a period of inactivity. Signing out removes the session token from the device.

# Shared devices
On a shared device, sign out when you are finished. Clearing site data also removes the encryption key from that device.$t$),

  ('vulnerability-disclosure-policy', 'Reporting a security bug.',
   $t$# How to report
Send a description of the issue, the steps to reproduce it, and its potential impact to our support address. Do not test against another person's account, and do not access data that is not yours.

# What we will do
We acknowledge a report, investigate it, and tell you the outcome. We will not pursue legal action against a researcher who acts in good faith and stays within this policy.

# What is out of scope
Reports that require physical access to a device, that rely on a compromised email account, or that describe a missing feature rather than a vulnerability.

# Disclosure
Please give us time to fix the issue before publishing details.$t$),

  ('anti-bullying-policy', 'Bullying is not allowed.',
   $t$# What counts
Repeated unwanted contact after being asked to stop, mocking a person's appearance, identity or family, spreading rumours, and coordinating others against a person.

# What to do
Block the person, then report the conversation. Blocking stops new messages from reaching you. Reporting puts the conversation in the moderation queue.

# What we do
A confirmed pattern of bullying results in a warning, then a restriction, then suspension. Severe cases are suspended immediately.

# What we cannot do
We cannot read your encrypted messages. A report includes the messages you choose to attach, which is how we see what happened.$t$),

  ('anti-harassment-policy', 'Harassment is not allowed.',
   $t$# What counts
Threats, sexual harassment, stalking, doxxing, and targeted abuse based on a person's identity.

# Zero tolerance
Harassment results in immediate suspension where the evidence is clear. Doxxing — publishing someone's address, workplace or family details without consent — is treated as a serious violation.

# Reporting
Report the message or the profile. Attach the messages that show the pattern. Reports are reviewed by a human.

# Safety
If you are in immediate danger, contact your local emergency service. We can act on the account, but we cannot intervene physically.$t$),

  ('child-safety-policy', 'Protecting minors.',
   $t$# Absolute prohibition
Sexual content involving a minor is prohibited without exception. Accounts that produce or share it are terminated, and the material is reported to the relevant authority.

# Age
You must be old enough to consent to online services in your country, or have a guardian's permission, to hold an account.

# Grooming
Adults attempting to build a sexual relationship with a minor are terminated and reported.

# Reporting
Report the conversation or profile immediately. Reports involving a minor are prioritised.

# What we cannot do
Messages are end-to-end encrypted, so we cannot scan for this content automatically. We act on reports.$t$),

  ('community-guidelines', 'How we expect people to behave.',
   $t$# The short version
Treat people the way you would in a room with them. Do not threaten, do not harass, do not spam, do not impersonate.

# Specifics
Do not send unsolicited sexual content. Do not add people to groups to advertise. Do not use a display name or photo to pretend to be someone else. Do not share another person's private information.

# Disagreement is allowed
Strong disagreement, criticism and argument are not violations. Harassment is a pattern of behaviour directed at a person, not a single sharp message.

# Enforcement
Warnings, feature restrictions, suspension, termination — in that order, except where the violation is serious enough to skip steps.$t$),

  ('impersonation-policy', 'Do not pretend to be someone else.',
   $t$# What counts
Using another person's name, photo or username to make people believe you are them. Claiming to represent Mesta Chat. Creating an account designed to look like an existing one.

# Usernames
Usernames are unique. A username that is clearly designed to impersonate another account is reclaimed.

# Parody and commentary
An account that clearly labels itself as parody or commentary is not impersonation, provided it does not mislead people about who is speaking.

# Reporting
Report the profile. Include the account you believe is being impersonated.

# Outcome
A confirmed impersonation account is renamed or terminated.$t$),

  ('reporting-and-blocking-policy', 'How to report and block.',
   $t$# Blocking
Blocking a person stops their messages from reaching you and hides your profile from them. Blocking takes effect immediately and does not notify the person.

# Reporting
Reporting sends the conversation to the moderation queue. You choose which messages to attach. A report is not visible to the person you reported.

# What happens next
A human reviews the report. Depending on the outcome we may take no action, warn the account, restrict a feature, or suspend the account.

# Appeals
The reported account can appeal a suspension through support.

# Your data
A report is retained for as long as needed to review it and to detect repeat patterns.$t$),

  ('spam-prevention-policy', 'Unsolicited bulk messages.',
   $t$# What counts
Sending the same message to many people who did not ask for it, adding people to groups to advertise, and automated account creation.

# What we do
We rate-limit message sending and account creation. Accounts that show bulk-sending patterns are restricted.

# Reporting
Report the message. Do not reply — replying confirms your account is active.

# Blocking
Blocking stops further messages immediately.

# What we cannot do
We cannot read your messages to detect spam automatically. Detection relies on rate limits, account patterns, and reports.$t$),

  ('threats-and-abuse-policy', 'Threats of violence.',
   $t$# Zero tolerance
A credible threat of violence against a person or a group results in immediate suspension.

# What counts
A statement of intent to cause physical harm, a threat against someone's family, and incitement for others to cause harm.

# Reporting
Report the message immediately and attach it. Threats are prioritised in the moderation queue.

# Law enforcement
Where there is a credible risk to a person's safety, we may report the account to the relevant authority as the law requires.

# Immediate danger
If you are in immediate danger, contact your local emergency service first.$t$)
) as v(policy_key, summary, content)
where p.policy_key = v.policy_key;
