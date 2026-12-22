# Cómo funciona
> De dónde salen los precios de GasolinerasCercanas, cada cuánto se actualizan, cómo calculamos las medias y qué limitaciones tienen los datos.

## De dónde salen los precios

Todos los precios proceden del **Geoportal de Hidrocarburos del Ministerio para la Transición Ecológica y el Reto Demográfico**. La normativa obliga a las estaciones de servicio a comunicar sus precios al Ministerio, que los publica como datos abiertos. Nosotros los descargamos tal cual, sin modificarlos. Si el servicio de datos no responde, usamos el archivo que publica cada hora el mismo Geoportal.

De cada gasolinera recibimos:

- el nombre o rótulo, la dirección, el municipio y las coordenadas;
- el horario que declara;
- el precio de cada combustible que vende: gasolina 95 y 98, diésel (gasóleo A), diésel mejorado, gasóleo B agrícola, GLP, gas natural, AdBlue, etc.

## Cada cuánto se actualizan

Descargamos los precios **dos veces al día**, a primera hora de la mañana y a primera hora de la tarde. Cada página indica la fecha y hora de la última actualización.

Las gasolineras pueden cambiar sus precios en cualquier momento, y no todas los comunican al instante. **El precio válido es siempre el que marca el surtidor.**

## Cómo calculamos los datos

- **Precio medio:** es la media simple de los precios de todas las gasolineras de la zona que venden ese combustible, sin ponderar por ventas, que no son públicas.
- **Diferencia en un depósito:** la diferencia de precio por litro entre la más barata y la más cara, multiplicada por 50 litros.
- **Gasolineras de bajo coste:** consideramos así las de las cadenas de bajo coste más extendidas (Plenoil, Ballenoil, Petroprix, Plenergy y Gasexpress). Hay muchas otras gasolineras independientes con precios bajos que no entran en esta cuenta.
- **24 horas:** marcamos como abiertas las 24 horas las que lo declaran así en su horario oficial.
- **Gasolineras cercanas:** la distancia es en línea recta, no por carretera.
- **Carreteras y polígonos:** los deducimos de la dirección que declara cada gasolinera, así que pueden faltar algunos.

## Qué escribimos nosotros

Los textos de las provincias, de los municipios con más gasolineras, las guías y el blog son propios, no copiados de otras webs. Los párrafos con datos del día, como el puesto de un municipio en su provincia o los pueblos cercanos con gasolineras más baratas, se calculan automáticamente con los precios oficiales.

## Limitaciones

- Algunas gasolineras tardan en comunicar los cambios de precio.
- El nombre que aparece es el que declara la gasolinera al Ministerio; a veces no coincide con el rótulo.
- Las gasolineras de cooperativas o de uso restringido pueden aparecer aunque solo vendan a socios.

Si encuentras un error, escríbenos a {email}. Más información en [sobre nosotros](/sobre-nosotros/).
