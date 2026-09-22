type DetailsFormProps = {
  clientName: string;
  phone: string;
  email: string;
  note: string;
  error: string;
  onChange: (field: "clientName" | "phone" | "email" | "note", value: string) => void;
  onSubmit: () => void;
};

export function DetailsForm({
  clientName,
  phone,
  email,
  note,
  error,
  onChange,
  onSubmit,
}: DetailsFormProps) {
  return (
    <div className="flex h-full flex-col">
      <p className="mb-4 text-sm text-[#b7b0a1]">Unesi podatke za rezervaciju.</p>

      <div className="grid gap-3">
        <input
          type="text"
          placeholder="Ime i prezime"
          value={clientName}
          onChange={(event) => onChange("clientName", event.target.value)}
          className="rounded-xl border border-[#a88432]/30 bg-[#101012] p-3"
        />
        <input
          type="tel"
          placeholder="Telefon"
          value={phone}
          onChange={(event) => onChange("phone", event.target.value)}
          className="rounded-xl border border-[#a88432]/30 bg-[#101012] p-3"
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(event) => onChange("email", event.target.value)}
          className="rounded-xl border border-[#a88432]/30 bg-[#101012] p-3"
        />
        <textarea
          placeholder="Napomena (opciono)"
          value={note}
          onChange={(event) => onChange("note", event.target.value)}
          className="min-h-24 rounded-xl border border-[#a88432]/30 bg-[#101012] p-3"
        />
      </div>

      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}

      <button
        type="button"
        onClick={onSubmit}
        className="mt-auto rounded-full bg-[#d7b867] px-6 py-3 font-display font-medium text-[#141416] transition hover:bg-[#ebcb77]"
      >
        Rezervisi
      </button>
    </div>
  );
}
