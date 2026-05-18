export default function DataTable({ title, columns, rows }) {
  function renderCell(row, column) {
    const value = row[column.key];

    if (column.key === "status") {
      const status = String(value || "").toLowerCase();
      const className =
        status === "online"
          ? "status-badge status-online"
          : status === "offline"
          ? "status-badge status-offline"
          : "status-badge";

      return <span className={className}>{value ?? "-"}</span>;
    }

    return value ?? "-";
  }

  return (
    <div className="card table-card">
      <div className="section-header">
        <h3>{title}</h3>
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>{column.label}</th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, index) => (
              <tr
                key={
                  row.id ||
                  row.slotId ||
                  row.campaignId ||
                  row.uploadedCampaignId ||
                  row.deviceId ||
                  index
                }
              >
                {columns.map((column) => (
                  <td key={column.key}>{renderCell(row, column)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}