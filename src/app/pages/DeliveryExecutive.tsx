import { Construction } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";

// No delivery_executives or delivery_orders table exists in the current database schema.
// This page is a placeholder until the relevant tables are added.

export function DeliveryExecutive() {
  return (
    <div className="p-6 flex items-center justify-center min-h-[60vh]">
      <Card className="max-w-md w-full shadow-sm">
        <CardContent className="p-10 text-center space-y-4">
          <Construction className="w-12 h-12 mx-auto text-muted-foreground opacity-50" />
          <h2 className="text-xl font-semibold">Delivery Executives</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Delivery executive management requires a <code className="bg-muted px-1 rounded text-xs">delivery_executives</code> table which is not yet in your database schema.
            Once added, this page will manage assignments and live tracking.
          </p>
          <p className="text-xs text-muted-foreground">Contact your developer to add this table.</p>
        </CardContent>
      </Card>
    </div>
  );
}
