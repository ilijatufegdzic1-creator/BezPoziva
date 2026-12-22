/** Where our own mail goes: site enquiries, and alerts Telegram did not take. */
export const operatorEmail = () =>
  process.env.CONTACT_EMAIL?.trim() || "ilijatufegdzic1@gmail.com";
