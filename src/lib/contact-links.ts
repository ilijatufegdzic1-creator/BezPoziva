/**
 * Call, Viber and WhatsApp links for the contact phone. Accepts the number as
 * people write it in Serbia ("060 123 4567") or in international form.
 */
export const contactLinks = (raw: string | undefined) => {
  const display = raw?.trim();
  if (!display) return null;

  const digits = display.replace(/[^\d+]/g, "");
  const international = digits.startsWith("+")
    ? digits
    : digits.startsWith("00")
      ? `+${digits.slice(2)}`
      : digits.startsWith("0")
        ? `+381${digits.slice(1)}`
        : `+${digits}`;
  if (international.length < 9) return null;

  return {
    display,
    tel: `tel:${international}`,
    viber: `viber://chat?number=${encodeURIComponent(international)}`,
    whatsapp: `https://wa.me/${international.slice(1)}`,
  };
};
