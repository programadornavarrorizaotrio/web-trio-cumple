-- La web del premio chibi ya está publicada (#180): desde el calendario del admin ya se le puede poner fecha.
update public.lanzables set listo = true where ajuste = 'chibi_abierto';
