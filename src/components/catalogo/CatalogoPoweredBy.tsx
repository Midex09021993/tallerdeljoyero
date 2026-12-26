export function CatalogoPoweredBy() {
  return (
    <div className="border-t border-[#b89a62]/20 bg-[#f6f4ef] px-5 py-4 text-center">
      <p className="text-[10px] leading-5 text-[#82796d]">
        Desarrollado por{" "}
        <a
          href="https://www.tallerdeljoyero.com/aurum-catalogo#modalidades"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#8a6b36] underline decoration-[#b89a62]/50 underline-offset-4 transition-colors hover:text-[#5f4724]"
          aria-label="Desarrollado por www.tallerdeljoyero.com. Conoce AURUM CATÁLOGO y sus ventajas."
        >
          www.tallerdeljoyero.com
        </a>
        <span className="mx-1.5 text-[#b89a62]">·</span>
        <a
          href="https://www.tallerdeljoyero.com/aurum-catalogo#modalidades"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#82796d] transition-colors hover:text-[#8a6b36]"
        >
          Conoce las ventajas de AURUM CATÁLOGO
        </a>
      </p>
    </div>
  );
}
