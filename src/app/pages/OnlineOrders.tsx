import { Construction } from "lucide-react";
import { Card, CardContent } from "../components/ui/card";

// No online_orders table exists in the current database schema.
// This page is a placeholder until an online_orders table is added.

export function OnlineOrders() {
  return (
    <div className="p-6 flex items-center justify-center min-h-[60vh]">
      <Card className="max-w-md w-full shadow-sm">
        <CardContent className="p-10 text-center space-y-4">
          <Construction className="w-12 h-12 mx-auto text-muted-foreground opacity-50" />
          <h2 className="text-xl font-semibold">Online Orders</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Online order integration (Swiggy, Zomato, etc.) is not yet connected to the database.
            Once an <code className="bg-muted px-1 rounded text-xs">online_orders</code> table is added to your schema, this page will display live orders.
          </p>
          <p className="text-xs text-muted-foreground">Contact your developer to add this table.</p>
        </CardContent>
      </Card>
    </div>
  );
}
