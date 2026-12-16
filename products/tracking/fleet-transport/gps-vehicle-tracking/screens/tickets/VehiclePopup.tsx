// Ticket Details › the vehicle's plate opens Grid View's own vehicle popup on Vehicle details
// (15 Dec 2026, Heeba). The same popups as Grid View (its tabs: Live Tracking, Track History, Nearby,
// Report, Immobilizer, Settings), fed with Grid View's own vehicle records (demo activity, labelled there).
import { useMemo, useState } from 'react';
import { useFleetData } from '../grid/useFleetData';
import { withDemoActivity } from '../grid/demo';
import { withFuel } from '../grid/fuel';
import { VehiclePopups, type OpenPopup } from '../grid/popups';
import { useFuelMonitoring } from '../shared/fuelAccess';

export function TicketVehiclePopup({
  companyId,
  vehicleId,
  onClose,
}: {
  companyId: string;
  vehicleId: string;
  onClose: () => void;
}) {
  // every vehicle of the company (Support Centre has one design for every user, no group limit)
  const data = useFleetData(companyId, null);
  const fuelOn = useFuelMonitoring(companyId);
  const [now] = useState(() => Date.now());
  const vehicles = useMemo(() => {
    const recs = withDemoActivity(data.vehicles, data.fencesOf, now);
    return fuelOn ? withFuel(recs, data.vehicles) : recs;
  }, [data.vehicles, data.fencesOf, now, fuelOn]);
  const [open, setOpen] = useState<OpenPopup>({ kind: 'details', id: vehicleId });
  // wait until the vehicle is loaded (the popup needs its record)
  if (!vehicles.some((v) => v.id === open.id)) return null;
  return <VehiclePopups open={open} vehicles={vehicles} fleet={vehicles} onOpen={setOpen} onClose={onClose} />;
}
