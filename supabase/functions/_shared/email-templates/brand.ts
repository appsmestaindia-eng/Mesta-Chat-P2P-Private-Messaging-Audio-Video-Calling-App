// Colours and name taken from the app's own theme (--primary 234 32% 51%).
export const brand = {
  name: "Mesta Chat",
  url: "https://chat.mesta.in",
  // Served by the app itself over HTTPS so mail clients can load it.
  logoUrl: "https://chat.mesta.in/brand/mesta-mark.png",
  companyLogoUrl: "https://chat.mesta.in/brand/mesta-company.png",
  companyName: "An Mesta Company",
  address:
    "507/3rd Cross, Near Ganesh Temple, Bevinamaracolony, Kannamangala, Bengaluru, Karnataka - 560115",
  // Verified Resend sender on updates.mesta.in (status: verified).
  // loudly instead of going out from an unverified address.
  sender: "no-reply@updates.mesta.in",
  colors: {
    page: "#f7f7f9",
    card: "#ffffff",
    text: "#121212",
    muted: "#6b6b76",
    border: "#e4e4ea",
    tint: "#f1f2f9",
    primary: "#5a63ac",
    primaryText: "#ffffff",
  },
  fonts: {
    body: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    heading: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
} as const;
