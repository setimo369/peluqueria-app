      {step !== 'service' && service && (
        <div className="mb-5 flex items-center gap-4 rounded-brand border border-primary/40 bg-surface p-3">
          {service.photo_url ? (
            <img
              src={service.photo_url}
              alt={service.name}
              className="h-20 w-20 shrink-0 rounded-brand object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-brand bg-primary/10 font-display text-2xl text-primary">
              {service.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">{service.name}</p>
            <p className="text-sm font-semibold text-primary">
              {formatMoney(service.price, symbol, brand.locale)} · {service.duration_min} min
            </p>
            {service.description && (
              <p className="mt-0.5 line-clamp-2 text-xs text-muted">{service.description}</p>
            )}
          </div>
        </div>
      )}

      {step === 'service' && (
        <ul className="grid gap-3 landscape:grid-cols-2 sm:grid-cols-2">
          {services.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => chooseService(s.id)}
                className="flex w-full items-center gap-3 rounded-brand border border-line bg-surface p-3 text-left hover:border-primary"
              >
                {s.photo_url ? (
                  <img
                    src={s.photo_url}
                    alt={s.name}
                    className="h-16 w-16 shrink-0 rounded-brand object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-brand bg-primary/10 font-display text-xl text-primary">
                    {s.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{s.name}</p>
                  <p className="text-xs text-muted">{s.duration_min} min</p>
                  <p className="mt-0.5 text-sm font-semibold text-primary">
                    {formatMoney(s.price, symbol, brand.locale)}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === 'staff' && serviceId && (
        <ul className="space-y-3">
          <li>
            <button
              type="button"
              onClick={() => chooseStaff(null)}
              className="w-full rounded-brand border border-line bg-surface p-4 text-left hover:border-primary"
            >
              <p className="font-semibold">Cualquier profesional</p>
              <p className="text-sm text-muted">Te asignamos al primero disponible</p>
            </button>
          </li>
          {eligibleFor(serviceId).map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => chooseStaff(m.id)}
                className="flex w-full items-center gap-4 rounded-brand border border-line bg-surface p-4 text-left hover:border-primary"
              >
                {m.photo_url ? (
                  <img src={m.photo_url} alt={m.name} className="h-12 w-12 rounded-full object-cover" />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 font-display text-xl text-primary">
                    {m.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="font-semibold">{m.name}</p>
                  {m.bio && <p className="text-sm text-muted">{m.bio}</p>}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === 'time' && serviceId && (
        <SlotPicker
          serviceId={serviceId}
          staffId={staffId}
          selectedIso={slot?.iso ?? null}
          refreshKey={refreshKey}
          onSelect={chooseSlot}
        />
      )}

      {step === 'details' && service && slot && (
        <form onSubmit={submit} className="space-y-4">
          <div className="rounded-brand border border-line bg-surface p-4">
            <Row label="Fecha" value={capitalize(formatDate(slot.iso, tz, brand.locale))} />
            <Row label="Hora" value={formatTime(slot.iso, tz, brand.locale)} />
            {multi && (
              <Row
                label="Profesional"
                value={staff.find((s) => s.id === staffId)?.name ?? 'Primero disponible'}
              />
            )}
          </div>

          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Nombre completo *</span>
            <input
              className={inputCls}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              autoComplete="name"
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Teléfono / WhatsApp *</span>
            <input
              className={inputCls}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              inputMode="tel"
              autoComplete="tel"
              placeholder="Ej: 70012345"
              required
            />
            <span className="mt-1 block text-xs text-muted">
              Si no escribes el código de país, usamos +{brand.countryCode}.
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Correo (opcional)</span>
            <input
              className={inputCls}
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              autoComplete="email"
              placeholder="Para enviarte recordatorios"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Notas (opcional)</span>
            <textarea
              className={inputCls}
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-brand bg-primary px-6 py-3 font-semibold text-primary-ink disabled:opacity-60"
          >
            {submitting ? 'Reservando…' : 'Confirmar reserva'}
          </button>
        </form>
      )}
    </Layout>
  )
}
