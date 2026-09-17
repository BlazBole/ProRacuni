export function AdminEventFilters({ values, showCategory = true }: { values: { category?: string; outcome?: string; severity?: string; query?: string; days?: string }; showCategory?: boolean }) {
  return <form className="admin-filters" method="get">
    <label><span>Iskanje</span><input name="query" defaultValue={values.query} maxLength={100} placeholder="Dogodek, uporabnik ali podjetje" /></label>
    {showCategory && <label><span>Kategorija</span><select name="category" defaultValue={values.category ?? ""}><option value="">Vse kategorije</option><option value="BUSINESS">Poslovno</option><option value="SECURITY">Varnost</option><option value="ADMIN">Administracija</option><option value="SYSTEM">Sistem</option></select></label>}
    <label><span>Rezultat</span><select name="outcome" defaultValue={values.outcome ?? ""}><option value="">Vsi rezultati</option><option value="SUCCESS">Uspešno</option><option value="FAILURE">Napaka</option><option value="DENIED">Zavrnjeno</option></select></label>
    <label><span>Resnost</span><select name="severity" defaultValue={values.severity ?? ""}><option value="">Vse stopnje</option><option value="INFO">Informacija</option><option value="WARNING">Opozorilo</option><option value="ERROR">Napaka</option><option value="CRITICAL">Kritično</option></select></label>
    <label><span>Obdobje</span><select name="days" defaultValue={values.days ?? "30"}><option value="1">Zadnjih 24 ur</option><option value="7">Zadnjih 7 dni</option><option value="30">Zadnjih 30 dni</option><option value="90">Zadnjih 90 dni</option></select></label>
    <button className="primary-button compact" type="submit">Uporabi filtre</button>
  </form>;
}
