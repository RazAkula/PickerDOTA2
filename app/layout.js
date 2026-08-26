import "./globals.css";

export const metadata = {
  title: "Counter draft — Dota 2",
  description: "Автоматическая сетка контрпиков на основе статистики OpenDota",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
