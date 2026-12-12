import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Wrench, Gauge, Calendar, Plus, ShieldCheck, AlertCircle } from "lucide-react";

export function App() {
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [serviceModal, setServiceModal] = useState<boolean>(false);
  const [odoInput, setOdoInput] = useState<number>(121000);
  const [serviceNotes, setServiceNotes] = useState<string>("");
  const [partDesc, setPartDesc] = useState<string>("Oil Filter & 0W-20 Synthetic");
  const [partCost, setPartCost] = useState<number>(45);

  const queryClient = useQueryClient();

  const { data: vehicles = [] } = useQuery({
    queryKey: ["vehicles"],
    queryFn: async () => {
      const res = await fetch("/api/vehicles");
      return res.json();
    }
  });

  const { data: services = [] } = useQuery({
    queryKey: ["services", selectedVehicleId],
    queryFn: async () => {
      if (!selectedVehicleId) return [];
      const res = await fetch(`/api/vehicles/${selectedVehicleId}/services`);
      return res.json();
    },
    enabled: !!selectedVehicleId,
  });

  const logServiceMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch(`/api/vehicles/${selectedVehicleId}/services`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      queryClient.invalidateQueries({ queryKey: ["services", selectedVehicleId] });
      setServiceModal(false);
    }
  });

  return (
    <div>
      <nav className="nav">
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <Wrench color="#f59e0b" size={24} />
          <h1 style={{ fontSize: "1.25rem", fontWeight: 700 }}>GarageLedger</h1>
        </div>
      </nav>

      <main className="container">
        {!selectedVehicleId ? (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
              <h2>Active Vehicles & Maintenance Forecast</h2>
            </div>

            <div className="vehicle-grid">
              {vehicles.map((v: any) => (
                <div key={v.id} className="card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                    <h3>{v.nickname}</h3>
                    <span className="mono" style={{ color: "var(--accent)" }}>{v.year} {v.make} {v.model}</span>
                  </div>

                  <div style={{ display: "flex", gap: "1rem", color: "var(--text-secondary)", fontSize: "0.9rem", marginBottom: "1rem" }}>
                    <span><Gauge size={14} style={{ verticalAlign: "middle" }} /> {v.currentOdometer.toLocaleString()} {v.preferredUnit}</span>
                    <span><Calendar size={14} style={{ verticalAlign: "middle" }} /> {v.latestReadingDate || "Recorded"}</span>
                  </div>

                  <h4 style={{ fontSize: "0.85rem", textTransform: "uppercase", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>
                    Upcoming Schedules
                  </h4>

                  {v.schedules?.map((s: any) => (
                    <div key={s.id} style={{ background: "#0b1120", padding: "0.75rem", borderRadius: "6px", marginBottom: "0.5rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <strong>{s.serviceName}</strong>
                        <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                          Due: {s.forecast?.dueOdometer ? `${s.forecast.dueOdometer.toLocaleString()} km` : ""} {s.forecast?.dueDate ? `or ${s.forecast.dueDate}` : ""}
                        </div>
                      </div>
                      <span className={`badge badge-${s.forecast?.status || 'on_track'}`}>
                        {s.forecast?.status}
                      </span>
                    </div>
                  ))}

                  <button className="btn" style={{ marginTop: "1rem", width: "100%", justifyContent: "center" }} onClick={() => setSelectedVehicleId(v.id)}>
                    View Maintenance Log & Receipts
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
              <button className="btn btn-secondary" onClick={() => setSelectedVehicleId(null)}>← Back to Garage</button>
              <button className="btn" onClick={() => setServiceModal(true)}>
                <Plus size={16} /> Log Service Entry
              </button>
            </div>

            <div className="card">
              <h3>Service History & Itemized Expenses</h3>
              {services.length === 0 ? (
                <p style={{ textAlign: "center", padding: "2rem", color: "var(--text-secondary)" }}>No service entries recorded yet.</p>
              ) : (
                services.map((s: any) => (
                  <div key={s.id} style={{ borderBottom: "1px solid var(--border)", padding: "1rem 0" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.25rem" }}>
                      <strong>{s.serviceDate} ({s.isDiy ? "DIY Workshop" : s.shopName || "Repair Shop"})</strong>
                      <span className="mono" style={{ color: "var(--accent)" }}>${(s.totalCents / 100).toFixed(2)} CAD</span>
                    </div>
                    <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "0.5rem" }}>{s.notes || "Routine maintenance"}</p>
                    {s.lineItems?.map((li: any) => (
                      <div key={li.id} style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "flex", justifyContent: "space-between" }}>
                        <span>• {li.description} ({li.type})</span>
                        <span className="mono">${(li.amountCents / 100).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {serviceModal && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}>
            <div className="card" style={{ width: "100%", maxWidth: "450px" }}>
              <h3 style={{ marginBottom: "1rem" }}>Log Vehicle Service</h3>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Service Date</label>
                <input type="date" className="input" defaultValue={new Date().toISOString().split("T")[0]} id="serviceDate" />
              </div>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Odometer Reading (km)</label>
                <input type="number" className="input" value={odoInput} onChange={e => setOdoInput(Number(e.target.value))} />
              </div>
              <div style={{ marginBottom: "1rem" }}>
                <label style={{ display: "block", fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "0.25rem" }}>Line Item Description & Cost</label>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <input className="input" value={partDesc} onChange={e => setPartDesc(e.target.value)} />
                  <input type="number" className="input" style={{ width: "100px" }} value={partCost} onChange={e => setPartCost(Number(e.target.value))} />
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                <button className="btn btn-secondary" onClick={() => setServiceModal(false)}>Cancel</button>
                <button className="btn" onClick={() => {
                  const dateVal = (document.getElementById("serviceDate") as HTMLInputElement)?.value || new Date().toISOString().split("T")[0];
                  logServiceMutation.mutate({
                    serviceDate: dateVal,
                    odometer: odoInput,
                    isDiy: true,
                    notes: "Routine interval service performed",
                    lineItems: [
                      { type: "parts", description: partDesc, amount: partCost }
                    ]
                  });
                }}>
                  Save Service Record
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
