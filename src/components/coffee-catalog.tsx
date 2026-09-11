"use client";
import { useState } from "react";
import { COFFEE_MENU, priceLabel, type CartLine } from "@/lib/coffee-menu";
import { CoffeeIcon } from "./coffee-details";

interface Props { cart: CartLine[]; onChange: (cart: CartLine[]) => void; disabled: boolean }
export function CoffeeCatalog({ cart, onChange, disabled }: Props) {
  const [category, setCategory] = useState("Tümü");
  const [query, setQuery] = useState("");
  const products = COFFEE_MENU.filter(item => (category === "Tümü" || item.category === category) && item.name.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")));
  return <section className="coffee-catalog"><header><h2>▦ Ürün Seçimi</h2><input aria-label="Ürün ara" placeholder="⌕  Ürün ara…" value={query} onChange={e => setQuery(e.target.value)}/></header><div className="coffee-categories" aria-label="Ürün kategorileri">{["Tümü", "Kahveler", "Soğuk İçecekler", "Özel Tarifler", "Diğer"].map(value => <button key={value} aria-pressed={category === value} onClick={() => setCategory(value)}>{value}</button>)}</div><div className="coffee-products">{products.map(product => { const quantity = cart.find(item => item.productId === product.id)?.quantity || 0; return <button type="button" className="coffee-product" key={product.id} disabled={disabled || quantity >= 99} aria-label={`${product.name} ekle`} onClick={() => onChange(quantity ? cart.map(item => item.productId === product.id ? {...item, quantity:item.quantity+1} : item) : [...cart,{productId:product.id,quantity:1}])}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={`/coffee/${product.id}.webp`} alt="" width={140} height={80}/><span>{product.name}</span><span>{priceLabel(product.price)}<b aria-hidden="true">+</b></span></button>; })}</div>{products.length === 0 && <p className="coffee-no-products">Bu kategoride eşleşen ürün yok.</p>}</section>;
}
export function CoffeeCart({ cart, onChange, disabled, canSubmit }: Props & { canSubmit: boolean }) {
  const total = cart.reduce((sum,item) => sum + (COFFEE_MENU.find(product => product.id === item.productId)?.price || 0) * item.quantity,0);
  const count = cart.reduce((sum,item) => sum+item.quantity,0);
  const change = (id: string, quantity: number) => onChange(quantity <= 0 ? cart.filter(item => item.productId !== id) : cart.map(item => item.productId === id ? {...item,quantity:Math.min(99,quantity)} : item));
  return <section className="coffee-cart"><header><h2>Sipariş Özeti</h2><button disabled={disabled || !cart.length} onClick={() => onChange([])}>Temizle</button></header><div className="coffee-cart-lines">{cart.map(item => { const product = COFFEE_MENU.find(product => product.id === item.productId)!; return <div key={item.productId} className="coffee-cart-line">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={`/coffee/${product.id}.webp`} width={50} height={40} alt=""/><span>{product.name}</span><div className="coffee-quantity"><button aria-label={`${product.name} azalt`} disabled={disabled} onClick={() => change(product.id,item.quantity-1)}>−</button><output aria-label={`${product.name} adet`}>{item.quantity}</output><button aria-label={`${product.name} artır`} disabled={disabled || item.quantity >= 99} onClick={() => change(product.id,item.quantity+1)}>+</button></div><strong>{priceLabel(product.price * item.quantity)}</strong><button aria-label={`${product.name} kaldır`} disabled={disabled} onClick={() => change(product.id,0)}>×</button></div>; })}{!cart.length && <div className="coffee-cart-empty"><CoffeeIcon/><p>Siparişe ürün ekleyin.</p><small>Yalnızca numarayla da sipariş oluşturabilirsiniz.</small></div>}</div><div className="coffee-cart-total"><p>Ürün Adedi <span>{count}</span></p><p>Toplam Tutar <strong>{priceLabel(total)}</strong></p><button form="cashier-order-form" type="submit" disabled={disabled || !canSubmit} className="btn btn-primary">{disabled ? "Kaydediliyor…" : "Siparişi Tamamla　✓"}</button></div></section>;
}
