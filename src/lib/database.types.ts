// Same shape as `supabase gen types typescript`, written to match supabase/migrations.
export type OrderStatus = "pending" | "processing" | "completed" | "cancelled";

type OrderInput = {
  customer_name: string;
  customer_phone: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  notes?: string | null;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; full_name: string; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          order_number: number;
          customer_name: string;
          customer_phone: string;
          product_name: string;
          quantity: number;
          unit_price: number;
          total: number;
          notes: string | null;
          status: OrderStatus;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          search_text: string;
        };
        Insert: OrderInput;
        Update: Partial<OrderInput> & { status?: OrderStatus };
        Relationships: [
          {
            foreignKeyName: "orders_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      order_status_history: {
        Row: {
          id: number;
          order_id: string;
          from_status: OrderStatus | null;
          to_status: OrderStatus;
          changed_by: string | null;
          changed_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "order_status_history_changed_by_fkey";
            columns: ["changed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_status_history_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      order_status_counts: {
        Row: { status: OrderStatus; order_count: number; total_value: number };
        Relationships: [];
      };
    };
    Functions: Record<never, never>;
    Enums: { order_status: OrderStatus };
    CompositeTypes: Record<never, never>;
  };
};
