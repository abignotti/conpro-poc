"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { createOrder, type CreateOrderState } from "@/actions/orders";
import { customerTotals, feePerUnit } from "@/lib/pricing";
import { formatCLP } from "@/lib/format";

type Props = {
  campaignId: string;
  productName: string;
  unit: string;
  wholesalePrice: number;
  deliveryFeePerUnit: number;
  pickupFeePerUnit: number;
};

const initialState: CreateOrderState = { ok: false };

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-sm text-destructive">{msg}</p>;
}

export function CheckoutForm({
  campaignId,
  productName,
  unit,
  wholesalePrice,
  deliveryFeePerUnit,
  pickupFeePerUnit,
}: Props) {
  const [state, formAction, pending] = useActionState(createOrder, initialState);
  const [unitsStr, setUnitsStr] = useState("1");
  const [method, setMethod] = useState<"DELIVERY" | "PICKUP">("DELIVERY");

  const units = Math.max(1, Number.parseInt(unitsStr || "1", 10) || 1);
  const fee = feePerUnit(method, deliveryFeePerUnit, pickupFeePerUnit);
  const { productSubtotal, shippingTotal, total } = customerTotals({
    units,
    wholesalePrice,
    feePerUnit: fee,
  });
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid gap-8 md:grid-cols-[1fr_320px]">
      <input type="hidden" name="campaignId" value={campaignId} />

      <div className="space-y-5">
        {state.formError && (
          <p className="rounded-md border border-destructive/50 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {state.formError}
          </p>
        )}

        <div className="grid gap-2">
          <Label htmlFor="customerName">Nombre completo</Label>
          <Input id="customerName" name="customerName" autoComplete="name" />
          <FieldError msg={errors.customerName} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="customerEmail">Correo electrónico</Label>
            <Input id="customerEmail" name="customerEmail" type="email" autoComplete="email" />
            <FieldError msg={errors.customerEmail} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="customerPhone">Teléfono</Label>
            <Input id="customerPhone" name="customerPhone" inputMode="tel" autoComplete="tel" />
            <FieldError msg={errors.customerPhone} />
          </div>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="units">Cantidad de unidades ({unit})</Label>
          <Input
            id="units"
            name="units"
            type="number"
            min={1}
            value={unitsStr}
            onChange={(e) => setUnitsStr(e.target.value)}
            className="w-32"
          />
          <FieldError msg={errors.units} />
        </div>

        <div className="grid gap-2">
          <Label>Método de entrega</Label>
          <RadioGroup
            name="deliveryMethod"
            value={method}
            onValueChange={(v) => setMethod(v as "DELIVERY" | "PICKUP")}
            className="grid gap-2 sm:grid-cols-2"
          >
            <Label className="flex items-center gap-3 rounded-md border p-3 font-normal has-[:checked]:border-foreground">
              <RadioGroupItem value="DELIVERY" />
              <span>
                Despacho a domicilio
                <span className="block text-xs text-muted-foreground">
                  {formatCLP(deliveryFeePerUnit)} por unidad
                </span>
              </span>
            </Label>
            <Label className="flex items-center gap-3 rounded-md border p-3 font-normal has-[:checked]:border-foreground">
              <RadioGroupItem value="PICKUP" />
              <span>
                Retiro en punto
                <span className="block text-xs text-muted-foreground">
                  {formatCLP(pickupFeePerUnit)} por unidad
                </span>
              </span>
            </Label>
          </RadioGroup>
        </div>

        {method === "DELIVERY" ? (
          <div className="grid gap-2">
            <Label htmlFor="deliveryAddress">Dirección de entrega</Label>
            <Textarea id="deliveryAddress" name="deliveryAddress" rows={2} />
            <FieldError msg={errors.deliveryAddress} />
          </div>
        ) : (
          <div className="grid gap-2">
            <Label htmlFor="pickupPoint">Punto de retiro</Label>
            <Input id="pickupPoint" name="pickupPoint" placeholder="Ej. Local Conpro, Av. Providencia 1234" />
            <FieldError msg={errors.pickupPoint} />
          </div>
        )}
      </div>

      <aside className="h-fit rounded-lg border p-4">
        <h2 className="font-medium">Resumen del pedido</h2>
        <p className="mt-1 text-sm text-muted-foreground">{productName}</p>

        <Separator className="my-4" />

        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">
              Precio producto · {formatCLP(wholesalePrice)} × {units}
            </dt>
            <dd>{formatCLP(productSubtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">
              {method === "DELIVERY" ? "Despacho" : "Retiro"} · {formatCLP(fee)} × {units}
            </dt>
            <dd>{formatCLP(shippingTotal)}</dd>
          </div>
        </dl>

        <Separator className="my-4" />

        <div className="flex justify-between font-semibold">
          <span>Total a pagar</span>
          <span>{formatCLP(total)}</span>
        </div>

        <Button type="submit" className="mt-4 w-full" disabled={pending}>
          {pending ? "Procesando…" : "Confirmar (mock de pago)"}
        </Button>

        <p className="mt-3 text-xs text-muted-foreground">
          Esto es una simulación: no se cobra dinero ni se procesa ningún pago real.
        </p>
      </aside>
    </form>
  );
}
