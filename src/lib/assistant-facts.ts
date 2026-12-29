/** What the help chat may answer from, by area of the app. Server only. Keep every line true to the screens. */
import { BIZ_LIMITS, FREE_REPORT_DAYS } from "./plan-limits";
import { SITE } from "./site";

export const AREAS = {
  products: {
    about: "The three products Echora, Kasora and Crewora, which pages belong to which, separate subscriptions, switching between them",
    facts: [
      "Feedbaq sells three products with one login. Echora: inbox, topics, rules, connectors, import and alerts. Kasora: point of sale, bookings, customers, products, reports, receipt design and business profile. Crewora: attendance and leave, schedule and requests, payroll.",
      "Each product has its own plan (Free, Starter, Pro, Business). On the Billing page choose the product at the top, then upgrade or cancel that one. All-in-One, the fourth choice there, gives all three the same plan with one subscription; it needs the single-product subscriptions to have ended first.",
    ],
  },
  reviews: {
    about: "Inbox, review decisions and statuses, reply drafts, topics, automation rules, reclassifying",
    facts: [
      "The Inbox (menu: Inbox) lists reviews with one recommended action each: Escalate now, Reply, Log idea, Thank, No action or Ignore. A question mark means a person should double-check.",
      "In the Inbox you can search reviews, open one, ask for a reply draft, edit and copy it, change its status, assign it and add internal notes. For reviews pulled from a connected Google Play or App Store source you can press Post reply, which publishes the text you approved on that platform. Feedbaq never sends a reply on its own; for other sources you copy it.",
      "Topics (menu: Topics): admins add a topic with a short description in English, or start from a template for services, software or restaurants. New reviews use the change right away; Reclassify applies it to old reviews.",
      "Rules (menu: Rules): conditions on urgency, sentiment, topic or need for a reply can assign a review, change its status or email someone. All conditions in a rule must match, the first matching rule wins, and only untouched reviews are changed.",
      "A review that says it is waiting is analyzed automatically or with the classify button; it waits while the monthly limit is used up.",
    ],
  },
  import: {
    about: "Bringing reviews in: CSV upload, Google Sheets or Forms link, connectors, API keys, duplicates",
    facts: [
      "Upload once: Import page, choose a CSV file, up to 5 MB and 5,000 reviews, UTF-8, with a column of review text. Exports from Play Console and App Store Connect work.",
      "Google Sheets has two steps. Step 1, inside Google Sheets (not in Feedbaq): File, Share, Publish to web, choose CSV, copy the link. Step 2, inside Feedbaq: menu Connectors, paste the link. The sheet needs a column named review, text, comment or ulasan; rating and date are optional. Sync is daily or weekly on Echora Free, hourly on paid Echora plans.",
      "API: menu Alerts & API, create a key (shown once), then POST reviews to /api/v1/reviews with 'Authorization: Bearer <key>'. Up to 500 reviews per request and 60 requests per minute.",
      "Duplicates are skipped: the same text on the same date is counted once. A source that fails 5 times in a row is switched off; fix the link and switch it on again.",
    ],
  },
  alerts: {
    about: "Urgent alerts, Telegram, Slack, Discord, webhook, email notifications",
    facts: [
      "Menu Alerts & API has separate boxes for Slack, Discord and Telegram: paste the Slack or Discord incoming webhook address, or connect a Telegram bot, then send a test message. WhatsApp alerts are not available yet. Alerts are sent when a review is decided as Escalate now.",
    ],
  },
  cashier: {
    about: "Point of sale, cash drawer, shifts, receipts, discounts, tax, pay later, saved orders, voiding, barcode",
    facts: [
      "Point of sale (menu): tap items or scan a barcode, choose the payment method and complete the sale. Feedbaq records payments; it does not process them.",
      "Add items first under Products & services (price, cost, barcode, stock; leave stock empty to not track it). An admin can export the list as CSV and import a CSV there; items with the same barcode or name are updated. The Generate button makes a new barcode number, Barcode prints labels, and Add photo attaches a picture that also shows in the cashier.",
      "A shift records the cash in the drawer: open it with the starting cash and close it with the counted cash.",
      "Orders can be saved and finished later. The receipt can be sent by WhatsApp with a review link. Tax and service charge percentages are set in Business profile.",
      `Pay later with part payments needs a paid Kasora plan and a saved customer. Only an admin can cancel a sale; stock comes back. Free includes ${BIZ_LIMITS.trial.sales} sales a month.`,
    ],
  },
  bookings: {
    about: "Appointments, online booking page, capacity, opening hours, WhatsApp reminders, QR code",
    facts: [
      "Bookings (menu): add a booking for a customer who calls or walks in. Open 'online booking' in Business profile to let customers book from your link or QR code.",
      "Business profile sets the opening and closing time, how many customers can be served at once, and the services (added under Products & services with a duration).",
      "A booked visit has 'Remind on WhatsApp'; a finished one has 'Ask for a review'. Charging a booking at the cashier marks it done.",
      `Free includes ${BIZ_LIMITS.trial.bookings} staff bookings a month.`,
    ],
  },
  business: {
    about: "Business name, Google review link, review page, printable poster, customers, reports, exports",
    facts: [
      "Business profile (menu): business name, address, phone, currency, time zone, Google review link, QR codes and a printable poster for the public review page. Only an admin can change it.",
      "Customers (menu): contact details, visit history and money still owed; download as CSV. Online bookings add customers automatically.",
      `Reports (menu): revenue per day, payment methods, best sellers, expenses, tax and estimated profit. Free shows the last ${FREE_REPORT_DAYS} days; paid Kasora plans show 12 months and can download sales as CSV.`,
    ],
  },
  staff: {
    about: "Employees, cashier accounts, roles, attendance, clock in and out, lateness, work hours, shifts, swaps, overtime, claims, loans, payroll, salary, branches, leave, receipt design",
    facts: [
      "Menu Team & employees: the owner adds each person with name, email, password and role. Cashier uses the till, bookings and customers. Staff only clock in and ask for leave. Job title, phone and own start time are under Employee details.",
      "Menu Attendance & leave: press Clock in when you arrive and Clock out when you leave. Leave types are annual, sick, important matter and unpaid; send the request and the owner approves or rejects it there.",
      "Owners see on the same page who is in today, the monthly summary, a way to correct a day, and Working hours and rules: start time, late tolerance, annual leave days, and the location check radius.",
      "The location check, the attendance CSV, payroll, branches and history beyond 7 days are part of the paid Crewora plans.",
      "Menu Schedule & requests: the owner adds shifts and plans the week; everyone can ask for overtime, an expense claim, a salary loan or a shift swap, and the owner approves.",
      "Menu Payroll: the owner sets salaries and finalises each month; staff see their own payslips. Tax and social insurance are not calculated and no money is transferred.",
      "Branches are added at the bottom of Team & employees, and each employee can be assigned one. Stock is shared between branches.",
      "Menu Receipt design (owner): text at the top and bottom, 58 or 80 mm paper, what to show, a logo (paid Kasora plans), and Print a test.",
    ],
  },
  account: {
    about: "Team members, roles, password, workspace settings, downloading or deleting data, referrals, promo codes, reporting a bug",
    facts: [
      `To install on a phone: open ${process.env.APP_HOST || new URL(SITE).host} in the browser, then choose Add to Home Screen from the Share menu (iPhone) or Install app from the browser menu (Android). It opens full screen and still needs internet.`,
      "Team & employees (menu): an owner adds a member with email, password and role. Viewers only look; managers import, classify and manage reviews; owners also manage topics, rules and users; cashiers and staff see only their own screens. The new member confirms by email. There is an audit log.",
      "Settings (menu): change your name, workspace name and password, download all reviews as CSV, delete all reviews, or delete the workspace (cancel a paid subscription first).",
      "Billing (menu): the plan of each product, usage, promo codes and the invite link. When an invited friend classifies a first review, both get 200 bonus reviews.",
      "Report a bug (menu) sends a report to the Feedbaq team; valid reports earn a reward.",
    ],
  },
} as const;
export type Area = keyof typeof AREAS;
