"use client";

export default function SummaryTable({ history }) {
  return (
    <div className="neon-card p-4 overflow-x-auto">
      <h2 className="text-xl font-bold text-teal-300 mb-3">
        📄 Storico completo (giorno per giorno)
      </h2>

      <table className="min-w-full text-sm">
        <thead>
          <tr className="text-teal-300 border-b border-teal-500/30">
            <th className="px-3 py-1 text-left">Data</th>
            <th className="px-3 py-1 text-left">Ospiti</th>
            <th className="px-3 py-1 text-left">Prenotazioni</th>
            <th className="px-3 py-1 text-left">Picco Ospiti</th>
            <th className="px-3 py-1 text-left">Ora Picco</th>
          </tr>
        </thead>

        <tbody>
          {history.map((row) => (
            <tr key={row.id} className="border-b border-white/10">
              <td className="px-3 py-1">{row.date}</td>
              <td className="px-3 py-1 text-teal-300">{row.total_guests}</td>
              <td className="px-3 py-1">{row.total_reservations}</td>
              <td className="px-3 py-1">{row.peak_guests}</td>
              <td className="px-3 py-1">{row.peak_hour}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
