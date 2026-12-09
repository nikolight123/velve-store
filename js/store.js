/**
 * VELVE — Shared Store & Persistence Layer
 * Manages configuration, product catalog, inventory, and sales orders via localStorage.
 */

(function () {
  const STORAGE_KEYS = {
    CONFIG: 'velve_store_config_v1',
    PRODUCTS: 'velve_store_products_v6_clean',
    ORDERS: 'velve_store_orders_v3_clean',
    AUTH: 'velve_store_auth_v1',
    SESSION: 'velve_store_session_v1',
    SUPABASE: 'velve_supabase_config_v1'
  };

  // Production Cloud Credentials (Can be set here or via Admin Panel -> Configuración)
  const DEFAULT_SUPABASE_CONFIG = {
    url: (window.VELVE_SUPABASE_CONFIG && window.VELVE_SUPABASE_CONFIG.url) || 'https://agugjzlgvuwaqgsnzmhu.supabase.co',
    anonKey: (window.VELVE_SUPABASE_CONFIG && window.VELVE_SUPABASE_CONFIG.anonKey) || 'sb_publishable_XFWvr9HN8OrFpQGoogO7-A_5dRJoyg_',
    bucket: 'velve-media'
  };

  // In-memory state fallback so mobile browsers hitting localStorage 5MB quota
  // (e.g. iOS Safari or Private Browsing) NEVER drop cloud products or images.
  let _memConfig = null;
  let _memProducts = null;
  let _memOrders = null;

  // Purge legacy supplier inventory from localStorage automatically
  try {
    ['velve_store_products_v1', 'velve_store_products_v2', 'velve_store_products_v3', 'velve_store_products_v4', 'velve_store_products_v5'].forEach(k => {
      localStorage.removeItem(k);
    });
  } catch (e) {}

  const DEFAULT_AUTH = {
    username: 'Admin',
    password: 'Zapato123',
    role: 'Administrator'
  };

  // ---------------------------------------------------------------------------
  // 1. Default Configuration (CMS & Designer Mode)
  // ---------------------------------------------------------------------------
  const DEFAULT_CONFIG = {
    announcement: {
      enabled: true,
      text: 'Envío express gratuito en pedidos superiores a $180.000 COP',
      secondaryText: 'Ingeniería Textil Sin Costuras • Tacto Segunda Piel'
    },
    hero: {
      badge: 'Ingeniería Textil • Lujo Silencioso',
      title: 'Tan estructural como la seda, tan suave como Velve.',
      subtitle: 'Prendas sin costuras concebidas bajo la premisa del lujo silencioso y el confort anatómico: diseñadas para fundirse con tu cuerpo del estudio a la sastrería y a la noche.',
      ctaPrimaryText: 'Explorar Catálogo',
      ctaPrimaryLink: '#coleccion',
      ctaSecondaryText: 'Ver Sales -20%',
      ctaSecondaryLink: '#coleccion',
      image: 'assets/images/hero_model.jpg'
    },
    valueProp: {
      eyebrow: 'La Esencia Velve',
      title: 'Tan estructural como la seda,\ntan suave como Velve.',
      leadText: 'Muévete de formas que te hagan sentir bien. Creamos prendas base de ingeniería textil avanzada que actúan como una segunda piel ingrávida: sin costuras laterales que opriman, con soporte invisible y la estética sobria del lujo silencioso.',
      image: 'assets/images/velve_textile_atelier.jpg',
      tag1: 'Tejido Circular 0% Fricción',
      tag2: 'Tono sobre Tono • Alabaster & Warm Sand',
      feature1Title: 'Segunda Piel Sin Costuras',
      feature1Desc: 'Tejido en telar circular computarizado que elimina uniones rígidas, garantizando un tacto continuo que acompaña cada movimiento sin marcar.',
      feature2Title: 'Termo-Adaptabilidad & Poro Abierto',
      feature2Desc: 'Microfibras inteligentes de alta recuperación elástica que regulan la temperatura corporal y mantienen una caída impecable de la mañana a la noche.',
      feature3Title: 'Sistema Cromático Tono sobre Tono',
      feature3Desc: 'Paleta atemporal inspirada en materiales nobles —Obsidian Velvet, Alabaster Silk, Raw Cashmere, Warm Sand y Deep Espresso— pensada para el armario cápsula moderno.'
    },
    categories: {
      card1Title: 'La revolución del Body',
      card1Badge: 'Edición Insignia',
      card1Image: 'assets/images/velve_capsule_trio.jpg',
      card2Title: 'Movimiento Puro',
      card2Badge: 'Activewear & Studio',
      card2Image: 'assets/images/pilates_studio.jpg',
      card3Title: 'Líneas de Sastrería',
      card3Badge: 'Day-to-Night',
      card3Image: 'assets/images/blazer_transition.jpg',
      card4Title: 'Líneas Minimalistas',
      card4Badge: 'Cápsula Nocturne',
      card4Image: 'assets/images/evening_noir.jpg'
    },
    lookbook: {
      title: '24 Horas con la misma prenda base.',
      subtitle: 'Observa cómo una misma pieza sin costuras se transforma a lo largo del día. Selecciona un horario para descubrir la fórmula de estilismo.',
      morningTime: '07:30 AM',
      morningTitle: 'Studio & Movimiento',
      morningDesc: 'La prenda en solitario: sujeción suave y respirabilidad total durante tu práctica matutina.',
      morningImage: 'assets/images/pilates_studio.jpg',
      afternoonTime: '01:30 PM',
      afternoonTitle: 'Reunión & Sastrería',
      afternoonDesc: 'Superpon un blazer de lana estructurado y mocasines. El body actúa como un top pulcro e impecable.',
      afternoonImage: 'assets/images/blazer_transition.jpg',
      eveningTime: '08:30 PM',
      eveningTitle: 'Cena & Cóctel',
      eveningDesc: 'Pantalón fluido de satén negro, joyería dorada fina y labial vino tinto. Sofisticación sin esfuerzo.',
      eveningImage: 'assets/images/evening_noir.jpg'
    },
    manifesto: {
      quote: '"Muévete de formas que te hagan sentir bien. Tan estructural como la seda, tan suave como Velve: un lujo silencioso que abraza tu figura sin costuras y acompaña tu propio ritmo."',
      author: 'El Manifiesto Velve • Ingeniería Textil & Confort Anatómico'
    },
    ecommerce: {
      freeShippingThreshold: 180000,
      currency: 'COP',
      currencySymbol: '$',
      taxRate: 0.19,
      contactEmail: 'concierge@velvestudios.com',
      whatsappPhone: '+57 312 901 4455'
    }
  };

  // ---------------------------------------------------------------------------
  // 2. Default Products Catalog (Clean / Empty — Ready for Admin Input)
  // ---------------------------------------------------------------------------
  const DEFAULT_PRODUCTS = [];

  // ---------------------------------------------------------------------------
  // 3. Default Orders (Sales Control)
  // ---------------------------------------------------------------------------
  const DEFAULT_ORDERS = [];

  // ---------------------------------------------------------------------------
  // 4. Persistence API (window.VelveStore)
  // ---------------------------------------------------------------------------
  window.VelveStore = {
    // Config Methods
    getConfig: function () {
      if (_memConfig) {
        return JSON.parse(JSON.stringify(_memConfig));
      }
      try {
        const stored = localStorage.getItem(STORAGE_KEYS.CONFIG);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.announcement && parsed.announcement.text && parsed.announcement.text.includes('168')) {
            parsed.announcement.text = DEFAULT_CONFIG.announcement.text;
          }
          if (parsed.hero && parsed.hero.ctaSecondaryText === 'El Concepto Velve') {
            parsed.hero.ctaSecondaryText = DEFAULT_CONFIG.hero.ctaSecondaryText;
            parsed.hero.ctaSecondaryLink = DEFAULT_CONFIG.hero.ctaSecondaryLink;
          }
          if (parsed.hero && parsed.hero.title === 'Comodidad que transita contigo.') {
            parsed.hero.badge = DEFAULT_CONFIG.hero.badge;
            parsed.hero.title = DEFAULT_CONFIG.hero.title;
            parsed.hero.subtitle = DEFAULT_CONFIG.hero.subtitle;
          }
          if (parsed.valueProp && parsed.valueProp.image === 'assets/images/fabric_texture.jpg') {
            parsed.valueProp = Object.assign({}, DEFAULT_CONFIG.valueProp);
          }
          if (parsed.categories && parsed.categories.card1Image === 'assets/images/hero_model.jpg') {
            parsed.categories.card1Image = DEFAULT_CONFIG.categories.card1Image;
          }
          if (parsed.manifesto && parsed.manifesto.quote && parsed.manifesto.quote.includes('El lujo verdadero no grita')) {
            parsed.manifesto = Object.assign({}, DEFAULT_CONFIG.manifesto);
          }
          return Object.assign({}, DEFAULT_CONFIG, parsed);
        }
      } catch (e) {
        console.error('Error reading Velve config:', e);
      }
      return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    },

    saveConfig: function (newConfig, skipCloud = false) {
      _memConfig = JSON.parse(JSON.stringify(newConfig));
      try {
        localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(newConfig));
      } catch (e) {
        console.warn('localStorage quota hit for config, using in-memory state:', e);
      }
      window.dispatchEvent(new CustomEvent('velve:config-updated', { detail: newConfig }));
      if (!skipCloud && typeof this._pushConfigToCloud === 'function') {
        this._pushConfigToCloud(newConfig);
      }
      return true;
    },

    // Products Methods
    getProducts: function () {
      if (Array.isArray(_memProducts)) {
        return JSON.parse(JSON.stringify(_memProducts));
      }
      try {
        const stored = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            _memProducts = parsed;
            return JSON.parse(JSON.stringify(parsed));
          }
        }
      } catch (e) {
        console.error('Error reading Velve products:', e);
      }
      try {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(DEFAULT_PRODUCTS));
      } catch (e) {}
      _memProducts = JSON.parse(JSON.stringify(DEFAULT_PRODUCTS));
      return JSON.parse(JSON.stringify(DEFAULT_PRODUCTS));
    },

    saveProducts: function (products, skipCloud = false) {
      _memProducts = Array.isArray(products) ? JSON.parse(JSON.stringify(products)) : [];
      try {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(_memProducts));
      } catch (e) {
        console.warn('localStorage quota hit for products, serving from memory:', e);
      }
      window.dispatchEvent(new CustomEvent('velve:products-updated', { detail: _memProducts }));
      if (!skipCloud && typeof this._pushProductsToCloud === 'function') {
        this._pushProductsToCloud(_memProducts);
      }
      return true;
    },

    clearAllProducts: function () {
      this.saveProducts([]);
      if (typeof this._clearCloudProducts === 'function') {
        this._clearCloudProducts();
      }
      return true;
    },

    normalizeSizingConfig: function (productData) {
      const rawSizing = productData.sizing || {};
      const mode = rawSizing.mode || productData.sizingMode || 'one_size';

      if (mode === 'none') {
        return {
          mode: 'none',
          oneSizeLabel: 'Única',
          oneSizeRange: '',
          fullOneSizeLabel: 'Única',
          enabledSizes: []
        };
      }

      if (mode === 'one_size') {
        const label = (rawSizing.oneSizeLabel || productData.oneSizeLabel || 'Talla Única').trim() || 'Talla Única';
        const range = (rawSizing.oneSizeRange !== undefined ? rawSizing.oneSizeRange : (productData.oneSizeRange !== undefined ? productData.oneSizeRange : 'S a L')).trim();
        const fullLabel = range ? `${label} (${range})` : label;
        return {
          mode: 'one_size',
          oneSizeLabel: label,
          oneSizeRange: range,
          fullOneSizeLabel: fullLabel,
          enabledSizes: [fullLabel]
        };
      }

      // mode === 'multi_size'
      let enabled = Array.isArray(rawSizing.enabledSizes)
        ? rawSizing.enabledSizes.filter(Boolean)
        : (Array.isArray(productData.enabledSizes) ? productData.enabledSizes.filter(Boolean) : null);

      if (!enabled || enabled.length === 0) {
        const stockObj = productData.stock || { XS: 5, S: 10, M: 10, L: 5 };
        enabled = Object.keys(stockObj).filter(k => Number(stockObj[k]) > 0);
        if (enabled.length === 0) enabled = ['S', 'M', 'L'];
      }

      return {
        mode: 'multi_size',
        oneSizeLabel: 'Talla Única',
        oneSizeRange: 'S a L',
        fullOneSizeLabel: 'Talla Única (S a L)',
        enabledSizes: enabled
      };
    },

    getProductSizesInfo: function (product) {
      if (!product) {
        return {
          mode: 'one_size',
          oneSizeLabel: 'Talla Única',
          oneSizeRange: 'S a L',
          fullOneSizeLabel: 'Talla Única (S a L)',
          enabledSizes: ['Talla Única (S a L)'],
          defaultSize: 'Talla Única (S a L)',
          summaryText: 'Talla Única (S a L)'
        };
      }
      const sizing = this.normalizeSizingConfig(product);
      if (sizing.mode === 'none') {
        return Object.assign({}, sizing, {
          defaultSize: 'Única',
          summaryText: 'Sin talla específica'
        });
      }
      if (sizing.mode === 'one_size') {
        return Object.assign({}, sizing, {
          defaultSize: sizing.fullOneSizeLabel,
          summaryText: sizing.fullOneSizeLabel
        });
      }
      const firstSize = sizing.enabledSizes[0] || 'S';
      return Object.assign({}, sizing, {
        defaultSize: firstSize,
        summaryText: 'Tallas: ' + sizing.enabledSizes.join(', ')
      });
    },

    // -------------------------------------------------------------------------
    // Color Multi-Photo Gallery Helpers (100% backward compatible with cloud data)
    // -------------------------------------------------------------------------
    getColorImages: function (colorObj, fallbackImg = 'assets/images/velve_capsule_trio.jpg') {
      const list = [];
      const seen = new Set();
      const pushUnique = (url) => {
        if (!url || typeof url !== 'string') return;
        const clean = url.trim();
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          list.push(clean);
        }
      };

      if (colorObj) {
        if (Array.isArray(colorObj.images) && colorObj.images.length) {
          colorObj.images.forEach(pushUnique);
        }
        if (colorObj.image) {
          // Ensure primary image is preserved if not already inside images[]
          if (!seen.has(String(colorObj.image).trim())) {
            const primaryClean = String(colorObj.image).trim();
            if (primaryClean) {
              list.unshift(primaryClean);
              seen.add(primaryClean);
            }
          }
        }
      }

      if (list.length === 0 && fallbackImg) {
        pushUnique(fallbackImg);
      }
      return list;
    },

    normalizeColorVariant: function (c, fallbackImg, idx = 0, fallbackStock = 15) {
      const images = this.getColorImages(c, fallbackImg || 'assets/images/velve_capsule_trio.jpg');
      const primary = images[0] || fallbackImg || 'assets/images/velve_capsule_trio.jpg';
      return {
        name: (c && c.name ? String(c.name) : `Color ${idx + 1}`).trim(),
        hex: (c && c.hex) || '#161514',
        style: (c && c.style) || `background-color: ${(c && c.hex) || '#161514'};`,
        image: primary,
        images: images,
        active: idx === 0,
        stock: (c && c.stock !== undefined && c.stock !== null) ? Math.max(0, Number(c.stock)) : fallbackStock
      };
    },

    addProduct: function (productData) {
      const products = this.getProducts();
      const stockObj = productData.stock || { XS: 5, S: 10, M: 10, L: 5 };
      const initialTotal = Object.values(stockObj).reduce((a, b) => a + (Number(b) || 0), 0) || 30;
      const fallbackImg = productData.imagePrimary || 'assets/images/velve_capsule_trio.jpg';
      const defaultColors = productData.colors && productData.colors.length
        ? productData.colors.map((c, idx) => this.normalizeColorVariant(c, fallbackImg, idx, initialTotal))
        : [this.normalizeColorVariant({ name: 'Obsidian Velvet', hex: '#161514', image: fallbackImg, stock: initialTotal }, fallbackImg, 0, initialTotal)];

      const primaryImg = productData.imagePrimary || defaultColors[0]?.image || 'assets/images/velve_capsule_trio.jpg';
      const firstColorSecondImg = (defaultColors[0]?.images && defaultColors[0].images[1]) ? defaultColors[0].images[1] : null;
      const secondaryImg = productData.imageSecondary || firstColorSecondImg || defaultColors[1]?.image || primaryImg;
      const sizingConfig = this.normalizeSizingConfig(productData);

      const isSale = Boolean(
        productData.onSale ||
        (productData.badge && productData.badge.toLowerCase().includes('sale')) ||
        (productData.category && productData.category.toLowerCase().includes('sale')) ||
        (productData.oldPrice && Number(productData.oldPrice) > Number(productData.price))
      );
      const calcOldPrice = isSale && !productData.oldPrice
        ? Math.round((Number(productData.price || 94000) * 1.25) / 1000) * 1000
        : (productData.oldPrice ? Number(productData.oldPrice) : null);

      const customId = (productData.id && String(productData.id).trim())
        ? String(productData.id).trim()
        : ('velve-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900));

      const newProduct = Object.assign({
        status: 'active',
        stock: stockObj,
        onSale: isSale,
        oldPrice: calcOldPrice
      }, productData, {
        id: customId,
        imagePrimary: primaryImg,
        imageSecondary: secondaryImg,
        colors: defaultColors,
        sizing: sizingConfig
      });

      const existingIdx = products.findIndex(p => p.id === customId);
      if (existingIdx !== -1) {
        products[existingIdx] = newProduct;
      } else {
        products.unshift(newProduct);
      }
      this.saveProducts(products, true);
      if (typeof this._pushSingleProductToCloud === 'function') {
        this._pushSingleProductToCloud(newProduct);
      }
      return newProduct;
    },

    bulkImportProducts: function (itemsArray, mode = 'append') {
      if (!Array.isArray(itemsArray)) return { imported: 0, total: 0 };
      let current = mode === 'replace' ? [] : this.getProducts();
      let importedCount = 0;

      itemsArray.forEach((raw, idx) => {
        if (!raw || !raw.name) return;
        const stockObj = raw.stock || { XS: 5, S: 10, M: 10, L: 5 };
        const sumSizes = Object.values(stockObj).reduce((a, b) => a + (Number(b) || 0), 0) || 20;
        const fallbackImg = raw.imagePrimary || 'assets/images/velve_capsule_trio.jpg';
        const colors = Array.isArray(raw.colors) && raw.colors.length
          ? raw.colors.map((c, cIdx) => this.normalizeColorVariant(c, fallbackImg, cIdx, sumSizes))
          : [this.normalizeColorVariant({ name: 'Obsidian Velvet', hex: '#161514', image: fallbackImg, stock: sumSizes }, fallbackImg, 0, sumSizes)];

        const primaryImg = raw.imagePrimary || colors[0]?.image || 'assets/images/velve_capsule_trio.jpg';
        const firstColorSecondImg = (colors[0]?.images && colors[0].images[1]) ? colors[0].images[1] : null;
        const secondaryImg = raw.imageSecondary || firstColorSecondImg || colors[1]?.image || primaryImg;
        const priceNum = Number(raw.price) || 95000;
        const isSale = Boolean(
          raw.onSale ||
          (raw.badge && String(raw.badge).toLowerCase().includes('sale')) ||
          (raw.category && String(raw.category).toLowerCase().includes('sale')) ||
          (raw.oldPrice && Number(raw.oldPrice) > priceNum)
        );
        const calcOldPrice = isSale && !raw.oldPrice
          ? Math.round((priceNum * 1.25) / 1000) * 1000
          : (raw.oldPrice ? Number(raw.oldPrice) : null);

        const prodId = (raw.id && String(raw.id).trim())
          ? String(raw.id).trim()
          : ('VEL-' + Date.now() + '-' + (idx + 1));

        const sizingConfig = this.normalizeSizingConfig(raw);

        const normalized = {
          id: prodId,
          name: String(raw.name).trim(),
          category: raw.category || 'Bodies',
          price: priceNum,
          oldPrice: calcOldPrice,
          badge: raw.badge || (isSale ? 'Sale -20%' : ''),
          badgeClass: isSale ? 'badge-sale' : (raw.badge === 'Bestseller' ? 'badge-wine' : ''),
          imagePrimary: primaryImg,
          imageSecondary: secondaryImg,
          stock: stockObj,
          sizing: sizingConfig,
          colors: colors,
          description: raw.description || 'Prenda arquitectónica sin costuras confeccionada bajo el estándar de lujo silencioso Velve.',
          composition: raw.composition || '82% Microfibra de Poliamida 6.6, 18% Elastano Lycra®.',
          status: 'active',
          onSale: isSale
        };

        const existingIdx = current.findIndex(p => p.id.toLowerCase() === prodId.toLowerCase());
        if (existingIdx !== -1) {
          current[existingIdx] = normalized;
        } else {
          current.push(normalized);
        }
        importedCount++;
      });

      this.saveProducts(current);
      return { imported: importedCount, total: current.length };
    },

    updateProduct: function (id, updatedData) {
      const products = this.getProducts();
      const idx = products.findIndex(p => p.id === id);
      if (idx !== -1) {
        const existing = products[idx];
        // If only 1 color exists and stock was updated via modal, sync that single color's stock
        if (updatedData.stock && existing.colors && existing.colors.length === 1 && !updatedData.colors) {
          const sumStock = Object.values(updatedData.stock).reduce((a, b) => a + (Number(b) || 0), 0);
          existing.colors[0].stock = sumStock;
          if (updatedData.imagePrimary) {
            existing.colors[0].image = updatedData.imagePrimary;
            const curImgs = this.getColorImages(existing.colors[0], updatedData.imagePrimary);
            curImgs[0] = updatedData.imagePrimary;
            existing.colors[0].images = curImgs;
          }
        }
        const merged = Object.assign({}, existing, updatedData);
        if (Array.isArray(merged.colors) && merged.colors.length) {
          merged.colors = merged.colors.map((c, cIdx) =>
            this.normalizeColorVariant(c, merged.imagePrimary, cIdx, c.stock ?? 15)
          );
        }
        if (updatedData.sizing || updatedData.sizingMode || updatedData.enabledSizes || updatedData.oneSizeRange !== undefined) {
          merged.sizing = this.normalizeSizingConfig(merged);
        }
        if (
          (merged.badge && merged.badge.toLowerCase().includes('sale')) ||
          (merged.category && merged.category.toLowerCase().includes('sale'))
        ) {
          merged.onSale = true;
          if (!merged.oldPrice) {
            merged.oldPrice = Math.round((Number(merged.price || 94000) * 1.25) / 1000) * 1000;
          }
        }
        products[idx] = merged;
        this.saveProducts(products, true);
        if (typeof this._pushSingleProductToCloud === 'function') {
          this._pushSingleProductToCloud(merged);
        }
        return products[idx];
      }
      return null;
    },

    deleteProduct: function (id) {
      let products = this.getProducts();
      products = products.filter(p => p.id !== id);
      this.saveProducts(products);
      if (typeof this._deleteProductFromCloud === 'function') {
        this._deleteProductFromCloud(id);
      }
      return true;
    },

    updateColorStock: function (productId, colorName, newStock) {
      const products = this.getProducts();
      const prod = products.find(p => p.id === productId);
      if (!prod || !prod.colors) return null;
      const col = prod.colors.find(c => c.name.toLowerCase() === colorName.toLowerCase());
      if (col) {
        col.stock = Math.max(0, parseInt(newStock, 10) || 0);
        this.saveProducts(products, true);
        if (typeof this._pushSingleProductToCloud === 'function') {
          this._pushSingleProductToCloud(prod);
        }
        return col;
      }
      return null;
    },

    updateColorImage: function (productId, colorName, newImageUrl) {
      const products = this.getProducts();
      const prod = products.find(p => p.id === productId);
      if (!prod || !prod.colors) return null;
      const col = prod.colors.find(c => c.name.toLowerCase() === colorName.toLowerCase());
      if (col) {
        const currentImgs = this.getColorImages(col, prod.imagePrimary);
        const cleanUrl = (newImageUrl || '').trim();
        if (cleanUrl) {
          const rest = currentImgs.filter(u => u !== cleanUrl);
          col.images = [cleanUrl, ...rest];
          col.image = cleanUrl;
          if (prod.colors[0]?.name === col.name) {
            prod.imagePrimary = cleanUrl;
          }
        }
        this.saveProducts(products, true);
        if (typeof this._pushSingleProductToCloud === 'function') {
          this._pushSingleProductToCloud(prod);
        }
        return col;
      }
      return null;
    },

    // Safely append 1 or multiple new photos to an existing product color without losing existing images
    addColorImages: function (productId, colorName, newImageUrls) {
      const products = this.getProducts();
      const prod = products.find(p => p.id === productId);
      if (!prod || !prod.colors) return null;
      const col = prod.colors.find(c => c.name.toLowerCase() === colorName.toLowerCase());
      if (!col) return null;

      const existingImgs = this.getColorImages(col, prod.imagePrimary);
      const incoming = Array.isArray(newImageUrls) ? newImageUrls : [newImageUrls];
      const merged = existingImgs.slice();
      incoming.forEach(u => {
        const clean = (u || '').trim();
        if (clean && !merged.includes(clean)) {
          merged.push(clean);
        }
      });

      col.images = merged;
      col.image = merged[0] || col.image || prod.imagePrimary;

      if (prod.colors[0]?.name === col.name) {
        if (!prod.imagePrimary) prod.imagePrimary = col.image;
        if (merged[1] && (!prod.imageSecondary || prod.imageSecondary === prod.imagePrimary)) {
          prod.imageSecondary = merged[1];
        }
      }

      this.saveProducts(products, true);
      if (typeof this._pushSingleProductToCloud === 'function') {
        this._pushSingleProductToCloud(prod);
      }
      return col;
    },

    // Replace ordered gallery for a specific color (reordering cover, deleting 1 photo, adding photos)
    setColorGallery: function (productId, colorName, imagesArray) {
      const products = this.getProducts();
      const prod = products.find(p => p.id === productId);
      if (!prod || !prod.colors) return null;
      const col = prod.colors.find(c => c.name.toLowerCase() === colorName.toLowerCase());
      if (!col) return null;

      const cleanList = [];
      const seen = new Set();
      (Array.isArray(imagesArray) ? imagesArray : []).forEach(u => {
        const clean = (u || '').trim();
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          cleanList.push(clean);
        }
      });
      if (cleanList.length === 0) {
        cleanList.push(col.image || prod.imagePrimary || 'assets/images/velve_capsule_trio.jpg');
      }

      col.images = cleanList;
      col.image = cleanList[0];

      if (prod.colors[0]?.name === col.name) {
        prod.imagePrimary = col.image;
        if (cleanList[1]) {
          prod.imageSecondary = cleanList[1];
        }
      }

      this.saveProducts(products, true);
      if (typeof this._pushSingleProductToCloud === 'function') {
        this._pushSingleProductToCloud(prod);
      }
      return col;
    },

    updateAllProductImages: function (productId, { imagePrimary, imageSecondary, colorImages, colorGalleries, colorStocks }) {
      const products = this.getProducts();
      const prod = products.find(p => p.id === productId);
      if (!prod) return null;
      if (imagePrimary) prod.imagePrimary = imagePrimary;
      if (imageSecondary) prod.imageSecondary = imageSecondary;
      if (prod.colors) {
        prod.colors.forEach(c => {
          if (colorGalleries && Array.isArray(colorGalleries[c.name]) && colorGalleries[c.name].length) {
            const cleanGal = [];
            const seen = new Set();
            colorGalleries[c.name].forEach(u => {
              const cl = (u || '').trim();
              if (cl && !seen.has(cl)) {
                seen.add(cl);
                cleanGal.push(cl);
              }
            });
            if (cleanGal.length) {
              c.images = cleanGal;
              c.image = cleanGal[0];
            }
          } else if (colorImages && colorImages[c.name]) {
            const cur = this.getColorImages(c, prod.imagePrimary);
            const first = colorImages[c.name].trim();
            c.image = first;
            c.images = [first, ...cur.filter(u => u !== first)];
          }
          if (colorStocks && colorStocks[c.name] !== undefined) {
            c.stock = Math.max(0, parseInt(colorStocks[c.name], 10) || 0);
          }
        });
      }
      this.saveProducts(products, true);
      if (typeof this._pushSingleProductToCloud === 'function') {
        this._pushSingleProductToCloud(prod);
      }
      return prod;
    },

    // Orders Methods
    getOrders: function () {
      if (Array.isArray(_memOrders)) {
        return JSON.parse(JSON.stringify(_memOrders));
      }
      try {
        const stored = localStorage.getItem(STORAGE_KEYS.ORDERS);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            _memOrders = parsed;
            return JSON.parse(JSON.stringify(parsed));
          }
        }
      } catch (e) {
        console.error('Error reading Velve orders:', e);
      }
      return JSON.parse(JSON.stringify(DEFAULT_ORDERS));
    },

    saveOrders: function (orders, skipCloud = false) {
      _memOrders = Array.isArray(orders) ? JSON.parse(JSON.stringify(orders)) : [];
      try {
        localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(_memOrders));
      } catch (e) {
        console.warn('localStorage quota hit for orders, using in-memory state:', e);
      }
      window.dispatchEvent(new CustomEvent('velve:orders-updated', { detail: _memOrders }));
      if (!skipCloud && typeof this._pushOrdersToCloud === 'function') {
        this._pushOrdersToCloud(_memOrders);
      }
      return true;
    },

    createOrder: function (orderData) {
      const orders = this.getOrders();
      const newOrder = Object.assign({
        id: 'VEL-2026-' + Math.floor(1000 + Math.random() * 9000),
        date: new Date().toISOString().replace('T', ' ').substring(0, 16),
        status: 'Pendiente WhatsApp',
        paymentMethod: 'Transferencia / Contra Entrega WhatsApp'
      }, orderData);

      // Decrement stock in products catalog
      if (newOrder.items && Array.isArray(newOrder.items)) {
        const products = this.getProducts();
        newOrder.items.forEach(orderItem => {
          const prod = products.find(p => p.id === orderItem.id);
          if (prod) {
            // Decrement variant color stock if applicable
            if (prod.colors && orderItem.color) {
              const col = prod.colors.find(c => c.name.toLowerCase() === orderItem.color.toLowerCase());
              if (col) {
                col.stock = Math.max(0, (col.stock ?? 15) - (orderItem.qty || 1));
              }
            }
            // Decrement size stock
            if (prod.stock && prod.stock[orderItem.size] !== undefined) {
              prod.stock[orderItem.size] = Math.max(0, prod.stock[orderItem.size] - (orderItem.qty || 1));
            }
          }
        });
        this.saveProducts(products);
      }

      orders.unshift(newOrder);
      this.saveOrders(orders);
      return newOrder;
    },

    updateOrderStatus: function (orderId, newStatus) {
      const orders = this.getOrders();
      const order = orders.find(o => o.id === orderId);
      if (order) {
        order.status = newStatus;
        this.saveOrders(orders);
        return order;
      }
      return null;
    },

    // Sales Analytics Metrics
    getAnalytics: function () {
      const orders = this.getOrders();
      const products = this.getProducts();

      const totalRevenue = orders.reduce((sum, o) => sum + (o.status !== 'Cancelado' ? o.total : 0), 0);
      const totalOrders = orders.length;
      const averageOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;
      
      let totalUnitsSold = 0;
      orders.forEach(o => {
        if (o.status !== 'Cancelado' && o.items) {
          o.items.forEach(i => totalUnitsSold += (i.qty || 1));
        }
      });

      let totalInventoryUnits = 0;
      let lowStockAlerts = 0;
      products.forEach(p => {
        let productTotal = 0;
        if (p.colors && p.colors.length) {
          productTotal = p.colors.reduce((sum, c) => sum + (Number(c.stock) || 0), 0);
        } else if (p.stock && typeof p.stock === 'object') {
          productTotal = Object.values(p.stock).reduce((a, b) => a + (Number(b) || 0), 0);
        }
        totalInventoryUnits += productTotal;
        if (productTotal <= 10) lowStockAlerts++;
      });

      return {
        totalRevenue: totalRevenue,
        totalOrders: totalOrders,
        averageOrderValue: averageOrderValue,
        totalUnitsSold: totalUnitsSold,
        totalInventoryUnits: totalInventoryUnits,
        lowStockAlerts: lowStockAlerts
      };
    },

    // -------------------------------------------------------------------------
    // Authentication & Security API
    // -------------------------------------------------------------------------
    getAuthCredentials: function () {
      try {
        const stored = localStorage.getItem(STORAGE_KEYS.AUTH);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.password === 'velve2026') {
            parsed.password = 'Zapato123';
            parsed.username = 'Admin';
            localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(parsed));
          }
          return Object.assign({}, DEFAULT_AUTH, parsed);
        }
      } catch (e) {
        console.error('Error reading auth credentials:', e);
      }
      return Object.assign({}, DEFAULT_AUTH);
    },

    updateAuthCredentials: function (username, password) {
      try {
        const current = this.getAuthCredentials();
        const updated = {
          username: username ? username.trim() : current.username,
          password: password ? password.trim() : current.password,
          role: 'Administrator',
          updatedAt: new Date().toISOString()
        };
        localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(updated));
        return true;
      } catch (e) {
        console.error('Error updating auth credentials:', e);
        return false;
      }
    },

    login: function (userInput, passwordInput, remember = false) {
      const creds = this.getAuthCredentials();
      const u = (userInput || '').trim().toLowerCase();
      const p = (passwordInput || '').trim();

      const validUser = (u === 'admin') || (u === creds.username.toLowerCase()) || (u === 'admin@velvestudios.com');
      const validPass = (p === 'Zapato123') || (p === creds.password);

      if (validUser && validPass) {
        const session = {
          token: 'velve_auth_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9),
          username: creds.username || 'Admin',
          role: 'Administrator',
          loginTime: new Date().toISOString(),
          remember: !!remember
        };
        try {
          sessionStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
          if (remember) {
            localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
          }
        } catch (e) {}

        window.dispatchEvent(new CustomEvent('velve:auth-changed', { detail: { authenticated: true, session } }));
        return { success: true, session };
      }

      return { success: false, message: 'Usuario o contraseña incorrectos. Verifica tus credenciales.' };
    },

    isAuthenticated: function () {
      try {
        const sessionStr = sessionStorage.getItem(STORAGE_KEYS.SESSION) || localStorage.getItem(STORAGE_KEYS.SESSION);
        if (sessionStr) {
          const session = JSON.parse(sessionStr);
          if (session && session.token) {
            return true;
          }
        }
      } catch (e) {}
      return false;
    },

    getSession: function () {
      try {
        const sessionStr = sessionStorage.getItem(STORAGE_KEYS.SESSION) || localStorage.getItem(STORAGE_KEYS.SESSION);
        if (sessionStr) {
          return JSON.parse(sessionStr);
        }
      } catch (e) {}
      return null;
    },

    logout: function () {
      try {
        sessionStorage.removeItem(STORAGE_KEYS.SESSION);
        localStorage.removeItem(STORAGE_KEYS.SESSION);
      } catch (e) {}
      window.dispatchEvent(new CustomEvent('velve:auth-changed', { detail: { authenticated: false } }));
      return true;
    },

    // Reset All to Defaults (Preserves active admin session)
    resetAll: function () {
      localStorage.removeItem(STORAGE_KEYS.CONFIG);
      localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
      localStorage.removeItem(STORAGE_KEYS.ORDERS);
      this.saveConfig(DEFAULT_CONFIG);
      this.saveProducts(DEFAULT_PRODUCTS);
      this.saveOrders(DEFAULT_ORDERS);
      if (typeof this._clearCloudProducts === 'function') {
        this._clearCloudProducts();
      }
      window.dispatchEvent(new CustomEvent('velve:reset-defaults'));
      return true;
    },

    // -------------------------------------------------------------------------
    // 5. Automatic Image Optimizer (Mobile-Safe JPEG Compression) + Cloud Upload
    // -------------------------------------------------------------------------
    optimizeImageFile: function (file, options = {}) {
      const maxWidth = options.maxWidth || 1080;
      const maxHeight = options.maxHeight || 1440;
      const quality = options.quality || 0.82;
      const self = this;

      return new Promise((resolve, reject) => {
        if (!file || (file.type && !file.type.startsWith('image/'))) {
          reject(new Error('El archivo seleccionado no es una imagen válida.'));
          return;
        }

        const originalKb = Math.max(1, Math.round(file.size / 1024));
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
        reader.onload = (ev) => {
          const rawDataUrl = ev.target.result;
          const img = new Image();
          img.onerror = async () => {
            // Direct fallback upload for formats canvas cannot decode (e.g. certain mobile photos)
            if (self.isSupabaseConfigured()) {
              const directExt = (file.name && file.name.includes('.')) ? file.name.split('.').pop().toLowerCase() : 'jpg';
              const directUrl = await self.uploadBlobToSupabase(file, file.name, directExt, file.type || 'image/jpeg');
              if (directUrl) {
                resolve({ url: directUrl, originalKb, optimizedKb: originalKb, cloudUploaded: true });
                return;
              }
            }
            resolve({ url: rawDataUrl, originalKb, optimizedKb: originalKb, cloudUploaded: false });
          };
          img.onload = () => {
            try {
              let targetW = img.naturalWidth || img.width;
              let targetH = img.naturalHeight || img.height;
              if (targetW > maxWidth || targetH > maxHeight) {
                const ratio = Math.min(maxWidth / targetW, maxHeight / targetH);
                targetW = Math.max(1, Math.round(targetW * ratio));
                targetH = Math.max(1, Math.round(targetH * ratio));
              }

              const canvas = document.createElement('canvas');
              canvas.width = targetW;
              canvas.height = targetH;
              const ctx = canvas.getContext('2d');
              // Paint Alabaster Silk backdrop so PNG transparency converts cleanly to JPEG
              ctx.fillStyle = '#FAF8F5';
              ctx.fillRect(0, 0, targetW, targetH);
              ctx.drawImage(img, 0, 0, targetW, targetH);

              // Universal mobile-safe JPEG (100% compatible with iOS Safari, Android, Instagram & WhatsApp WebViews)
              const mimeType = 'image/jpeg';
              const ext = 'jpg';
              const compressedDataUrl = canvas.toDataURL(mimeType, quality);
              const optimizedKb = Math.max(1, Math.round((compressedDataUrl.length * 3) / 4 / 1024));

              // If Supabase is configured, upload directly to Storage bucket 'velve-media'
              if (self.isSupabaseConfigured()) {
                canvas.toBlob(async (blob) => {
                  const uploadPayload = blob || self._dataUrlToBlob(compressedDataUrl);
                  if (!uploadPayload) {
                    resolve({ url: compressedDataUrl, originalKb, optimizedKb, cloudUploaded: false });
                    return;
                  }
                  const uploadedUrl = await self.uploadBlobToSupabase(uploadPayload, file.name, ext, mimeType);
                  if (uploadedUrl) {
                    resolve({ url: uploadedUrl, originalKb, optimizedKb, cloudUploaded: true });
                  } else {
                    resolve({ url: compressedDataUrl, originalKb, optimizedKb, cloudUploaded: false });
                  }
                }, mimeType, quality);
              } else {
                resolve({ url: compressedDataUrl, originalKb, optimizedKb, cloudUploaded: false });
              }
            } catch (err) {
              resolve({ url: rawDataUrl, originalKb, optimizedKb: originalKb, cloudUploaded: false });
            }
          };
          img.src = rawDataUrl;
        };
        reader.readAsDataURL(file);
      });
    },

    _dataUrlToBlob: function (dataUrl) {
      try {
        if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return null;
        const parts = dataUrl.split(',');
        const mimeMatch = parts[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        const bstr = atob(parts[1]);
        let n = bstr.length;
        const u8 = new Uint8Array(n);
        while (n--) u8[n] = bstr.charCodeAt(n);
        return new Blob([u8], { type: mime });
      } catch (e) {
        return null;
      }
    },

    // -------------------------------------------------------------------------
    // 6. Supabase Cloud Sync Engine (100% Free Tier REST & Storage API)
    // -------------------------------------------------------------------------
    // Helper to sanitize Supabase URL (removes trailing slashes and /rest/v1 if pasted)
    _cleanSupabaseUrl: function (url) {
      if (!url) return '';
      return String(url)
        .trim()
        .replace(/\/rest\/v1\/?$/i, '')
        .replace(/\/+$/, '');
    },

    getSupabaseConfig: function () {
      try {
        const stored = localStorage.getItem(STORAGE_KEYS.SUPABASE);
        if (stored) {
          const parsed = JSON.parse(stored);
          return {
            url: this._cleanSupabaseUrl(parsed.url || DEFAULT_SUPABASE_CONFIG.url),
            anonKey: (parsed.anonKey || DEFAULT_SUPABASE_CONFIG.anonKey || '').trim(),
            bucket: parsed.bucket || DEFAULT_SUPABASE_CONFIG.bucket || 'velve-media'
          };
        }
      } catch (e) {}
      return {
        url: this._cleanSupabaseUrl(DEFAULT_SUPABASE_CONFIG.url),
        anonKey: (DEFAULT_SUPABASE_CONFIG.anonKey || '').trim(),
        bucket: DEFAULT_SUPABASE_CONFIG.bucket || 'velve-media'
      };
    },

    saveSupabaseConfig: function ({ url, anonKey, bucket }) {
      const clean = {
        url: this._cleanSupabaseUrl(url),
        anonKey: (anonKey || '').trim(),
        bucket: (bucket || 'velve-media').trim()
      };
      try {
        localStorage.setItem(STORAGE_KEYS.SUPABASE, JSON.stringify(clean));
      } catch (e) {}
      window.dispatchEvent(new CustomEvent('velve:supabase-config-updated', { detail: clean }));
      return clean;
    },

    isSupabaseConfigured: function () {
      const cfg = this.getSupabaseConfig();
      return Boolean(cfg.url && cfg.url.startsWith('https://') && cfg.anonKey && cfg.anonKey.length > 20);
    },

    _supabaseHeaders: function (extra = {}) {
      const cfg = this.getSupabaseConfig();
      const headers = {
        'apikey': cfg.anonKey,
        'Content-Type': 'application/json'
      };
      // IMPORTANT: Legacy Supabase anon keys are JWTs (start with "eyJ") and use Authorization: Bearer.
      // New opaque "sb_publishable_" keys are NOT JWTs — passing them in Authorization: Bearer causes 401/PGRST301!
      if (cfg.anonKey && cfg.anonKey.startsWith('eyJ')) {
        headers['Authorization'] = 'Bearer ' + cfg.anonKey;
      }
      return Object.assign(headers, extra);
    },

    uploadBlobToSupabase: async function (blob, originalName = 'prenda', ext = 'jpg', mimeType = 'image/jpeg') {
      if (!this.isSupabaseConfigured() || !blob) return null;
      const cfg = this.getSupabaseConfig();
      const safeBase = String(originalName || 'prenda')
        .replace(/\.[^/.]+$/, '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .substring(0, 36) || 'velve';
      const cleanExt = String(ext || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const objectPath = `products/${Date.now()}-${Math.floor(100 + Math.random() * 900)}-${safeBase}.${cleanExt}`;
      const uploadEndpoint = `${cfg.url}/storage/v1/object/${cfg.bucket}/${objectPath}`;

      const uploadHeaders = {
        'apikey': cfg.anonKey,
        'Content-Type': mimeType || blob.type || 'image/jpeg',
        'cache-control': '31536000',
        'x-upsert': 'true'
      };
      if (cfg.anonKey && cfg.anonKey.startsWith('eyJ')) {
        uploadHeaders['Authorization'] = 'Bearer ' + cfg.anonKey;
      }

      try {
        const res = await fetch(uploadEndpoint, {
          method: 'POST',
          headers: uploadHeaders,
          body: blob
        });
        if (res.ok) {
          return `${cfg.url}/storage/v1/object/public/${cfg.bucket}/${objectPath}`;
        }
        // Fallback: some older Storage policies expect Authorization header even with opaque key
        if ((res.status === 400 || res.status === 401 || res.status === 403) && !uploadHeaders['Authorization']) {
          uploadHeaders['Authorization'] = 'Bearer ' + cfg.anonKey;
          const retryRes = await fetch(uploadEndpoint, {
            method: 'POST',
            headers: uploadHeaders,
            body: blob
          });
          if (retryRes.ok) {
            return `${cfg.url}/storage/v1/object/public/${cfg.bucket}/${objectPath}`;
          }
          console.warn('Supabase Storage upload retry failed:', retryRes.status);
        } else {
          console.warn('Supabase Storage upload status:', res.status);
        }
      } catch (e) {
        console.warn('Supabase Storage upload error:', e);
      }
      return null;
    },

    // Automatically converts any inline data:image/... Base64 strings into fast Supabase Storage URLs
    _migrateDataUrlToCloud: async function (imgStr, nameHint = 'velve') {
      if (!imgStr || typeof imgStr !== 'string' || !imgStr.startsWith('data:image/')) {
        return imgStr;
      }
      const blob = this._dataUrlToBlob(imgStr);
      if (!blob) return imgStr;
      const mime = blob.type || 'image/jpeg';
      const ext = mime.includes('png') ? 'png' : (mime.includes('webp') ? 'webp' : 'jpg');
      const cloudUrl = await this.uploadBlobToSupabase(blob, nameHint, ext, mime);
      return cloudUrl || imgStr;
    },

    _ensureCloudMediaInProducts: async function (productsArray) {
      if (!this.isSupabaseConfigured() || !Array.isArray(productsArray)) return productsArray;
      const migratedList = [];
      let changedAny = false;
      for (let i = 0; i < productsArray.length; i++) {
        const p = JSON.parse(JSON.stringify(productsArray[i]));
        const urlMap = new Map();
        const migrateCached = async (u, hint) => {
          if (!u || typeof u !== 'string' || !u.startsWith('data:image/')) return u;
          if (urlMap.has(u)) return urlMap.get(u);
          const next = await this._migrateDataUrlToCloud(u, hint);
          urlMap.set(u, next);
          if (next !== u) changedAny = true;
          return next;
        };

        p.imagePrimary = await migrateCached(p.imagePrimary, p.id || 'primary');
        p.imageSecondary = await migrateCached(p.imageSecondary, (p.id || 'sec') + '-sec');
        if (Array.isArray(p.colors)) {
          for (let c = 0; c < p.colors.length; c++) {
            const col = p.colors[c];
            col.image = await migrateCached(col.image, `${p.id || 'col'}-${col.name || c}`);
            if (Array.isArray(col.images)) {
              const nextImgs = [];
              for (let k = 0; k < col.images.length; k++) {
                nextImgs.push(await migrateCached(col.images[k], `${p.id || 'col'}-${col.name || c}-${k}`));
              }
              col.images = nextImgs;
              if (nextImgs[0]) col.image = nextImgs[0];
            }
          }
        }
        migratedList.push(p);
      }
      if (changedAny && Array.isArray(_memProducts)) {
        const byId = new Map(migratedList.map(x => [x.id, x]));
        _memProducts = _memProducts.map(x => byId.get(x.id) || x);
        try {
          localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(_memProducts));
        } catch (e) {}
      }
      return migratedList;
    },

    testSupabaseConnection: async function () {
      if (!this.isSupabaseConfigured()) {
        return { ok: false, message: 'Ingresa primero la URL del proyecto y la llave pública de Supabase.' };
      }
      const cfg = this.getSupabaseConfig();
      try {
        const res = await fetch(`${cfg.url}/rest/v1/velve_products?select=id`, {
          method: 'GET',
          cache: 'no-store',
          headers: this._supabaseHeaders()
        });
        if (res.ok) {
          const rows = await res.json();
          const count = Array.isArray(rows) ? rows.length : 0;
          return {
            ok: true,
            count: count,
            message: `Conexión exitosa con Supabase (${count} prenda${count === 1 ? '' : 's'} en la nube).`
          };
        }
        const errBody = await res.text();
        if (res.status === 404 || errBody.includes('relation') || errBody.includes('does not exist') || errBody.includes('PGRST')) {
          return {
            ok: false,
            needsSchema: true,
            message: 'Conectado al servidor Supabase, pero falta crear las tablas. Copia y ejecuta el Script SQL en el SQL Editor de Supabase.'
          };
        }
        return { ok: false, message: `Respuesta de Supabase (${res.status}): verifica tu llave anon public.` };
      } catch (e) {
        return { ok: false, message: 'No se pudo conectar con la URL de Supabase. Verifica que empiece por https://xxx.supabase.co' };
      }
    },

    _pushConfigToCloud: async function (configObj) {
      if (!this.isSupabaseConfigured()) return false;
      const cfg = this.getSupabaseConfig();
      try {
        const res = await fetch(`${cfg.url}/rest/v1/velve_config?on_conflict=key`, {
          method: 'POST',
          headers: this._supabaseHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
          body: JSON.stringify([{
            key: 'store_config',
            data: configObj,
            updated_at: new Date().toISOString()
          }])
        });
        return res.ok;
      } catch (e) {
        return false;
      }
    },

    _pushSingleProductToCloud: async function (productObj) {
      if (!this.isSupabaseConfigured() || !productObj || !productObj.id) return false;
      return this._pushProductsToCloud([productObj]);
    },

    _pushProductsToCloud: async function (productsArray) {
      if (!this.isSupabaseConfigured() || !Array.isArray(productsArray)) return false;
      const cfg = this.getSupabaseConfig();
      if (productsArray.length === 0) return true;
      const preparedProducts = await this._ensureCloudMediaInProducts(productsArray);
      let allOk = true;
      // Upsert one product at a time so large payloads never fail as a batch
      for (let i = 0; i < preparedProducts.length; i++) {
        const p = preparedProducts[i];
        const row = {
          id: String(p.id),
          name: String(p.name || 'Prenda Velve'),
          category: String(p.category || 'Bodies'),
          price: Number(p.price) || 0,
          on_sale: Boolean(p.onSale),
          status: String(p.status || 'active'),
          data: p,
          updated_at: new Date().toISOString()
        };
        try {
          const res = await fetch(`${cfg.url}/rest/v1/velve_products?on_conflict=id`, {
            method: 'POST',
            headers: this._supabaseHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
            body: JSON.stringify([row])
          });
          if (!res.ok) {
            allOk = false;
            const errTxt = await res.text().catch(() => '');
            this._lastCloudError = `HTTP ${res.status} (${errTxt.slice(0, 120)})`;
            console.warn('Supabase product push failed:', p.id, this._lastCloudError);
          }
        } catch (e) {
          allOk = false;
          this._lastCloudError = e.message || 'Error de red';
          console.warn('Supabase product push error:', p.id, e);
        }
      }
      return allOk;
    },

    _deleteProductFromCloud: async function (productId) {
      if (!this.isSupabaseConfigured() || !productId) return false;
      const cfg = this.getSupabaseConfig();
      try {
        const res = await fetch(`${cfg.url}/rest/v1/velve_products?id=eq.${encodeURIComponent(productId)}`, {
          method: 'DELETE',
          headers: this._supabaseHeaders()
        });
        return res.ok;
      } catch (e) {
        return false;
      }
    },

    _clearCloudProducts: async function () {
      if (!this.isSupabaseConfigured()) return false;
      const cfg = this.getSupabaseConfig();
      try {
        const res = await fetch(`${cfg.url}/rest/v1/velve_products?id=neq.__never__`, {
          method: 'DELETE',
          headers: this._supabaseHeaders()
        });
        return res.ok;
      } catch (e) {
        return false;
      }
    },

    _pushOrdersToCloud: async function (ordersArray) {
      if (!this.isSupabaseConfigured() || !Array.isArray(ordersArray) || ordersArray.length === 0) return false;
      const cfg = this.getSupabaseConfig();
      const rows = ordersArray.map(o => ({
        id: String(o.id),
        customer_name: (o.customer && o.customer.name) ? String(o.customer.name) : 'Cliente Velve',
        customer_phone: (o.customer && o.customer.phone) ? String(o.customer.phone) : '',
        customer_city: (o.customer && o.customer.city) ? String(o.customer.city) : '',
        total: Number(o.total) || 0,
        status: String(o.status || 'Pendiente WhatsApp'),
        data: o,
        updated_at: new Date().toISOString()
      }));
      try {
        const res = await fetch(`${cfg.url}/rest/v1/velve_orders?on_conflict=id`, {
          method: 'POST',
          headers: this._supabaseHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
          body: JSON.stringify(rows)
        });
        return res.ok;
      } catch (e) {
        return false;
      }
    },

    pushAllToCloud: async function () {
      if (!this.isSupabaseConfigured()) return { ok: false, message: 'Supabase no está configurado.' };
      this._lastCloudError = '';
      const prods = this.getProducts();
      const cOk = await this._pushConfigToCloud(this.getConfig());
      const pOk = await this._pushProductsToCloud(prods);
      const oOk = await this._pushOrdersToCloud(this.getOrders());
      return {
        ok: cOk && pOk,
        message: (cOk && pOk)
          ? `${prods.length} prenda(s), configuración y pedidos sincronizados en Supabase.`
          : `Error al subir a la nube${this._lastCloudError ? ': ' + this._lastCloudError : '. Verifica tu conexión y el script SQL.'}`
      };
    },

    syncFromCloud: async function () {
      if (!this.isSupabaseConfigured()) return { synced: false };
      const cfg = this.getSupabaseConfig();
      let updatedAny = false;
      try {
        // 1. Pull Config (cache: 'no-store' prevents iOS Safari from serving stale empty responses)
        const resCfg = await fetch(`${cfg.url}/rest/v1/velve_config?key=eq.store_config&select=data`, {
          method: 'GET',
          cache: 'no-store',
          headers: this._supabaseHeaders()
        });
        if (resCfg.ok) {
          const rowsCfg = await resCfg.json();
          if (Array.isArray(rowsCfg) && rowsCfg.length > 0 && rowsCfg[0].data) {
            const mergedCfg = Object.assign({}, DEFAULT_CONFIG, rowsCfg[0].data);
            this.saveConfig(mergedCfg, true);
            updatedAny = true;
          }
        }

        // 2. Pull Products (never overwrite non-empty local catalog with an empty cloud response)
        const resProd = await fetch(`${cfg.url}/rest/v1/velve_products?select=data,updated_at&order=created_at.desc`, {
          method: 'GET',
          cache: 'no-store',
          headers: this._supabaseHeaders()
        });
        if (resProd.ok) {
          const rowsProd = await resProd.json();
          if (Array.isArray(rowsProd)) {
            const cloudProducts = rowsProd.map(r => r.data).filter(Boolean);
            const localProducts = this.getProducts();
            if (cloudProducts.length > 0) {
              this.saveProducts(cloudProducts, true);
              updatedAny = true;
            } else if (localProducts.length === 0) {
              this.saveProducts([], true);
            }
          }
        }

        // 3. Pull Orders (never overwrite non-empty local orders with an empty cloud response)
        const resOrd = await fetch(`${cfg.url}/rest/v1/velve_orders?select=data,created_at&order=created_at.desc`, {
          method: 'GET',
          cache: 'no-store',
          headers: this._supabaseHeaders()
        });
        if (resOrd.ok) {
          const rowsOrd = await resOrd.json();
          if (Array.isArray(rowsOrd)) {
            const cloudOrders = rowsOrd.map(r => r.data).filter(Boolean);
            const localOrders = this.getOrders();
            if (cloudOrders.length > 0) {
              this.saveOrders(cloudOrders, true);
              updatedAny = true;
            } else if (localOrders.length === 0) {
              this.saveOrders([], true);
            }
          }
        }

        if (updatedAny) {
          window.dispatchEvent(new CustomEvent('velve:cloud-synced'));
        }
        return { synced: updatedAny };
      } catch (e) {
        console.warn('Error syncing from Supabase:', e);
        return { synced: false };
      }
    }
  };

  // Seed data safely (wrapped in try/catch for Safari strict Private Browsing)
  try {
    if (!localStorage.getItem(STORAGE_KEYS.CONFIG)) {
      window.VelveStore.saveConfig(DEFAULT_CONFIG, true);
    }
    if (!localStorage.getItem(STORAGE_KEYS.PRODUCTS)) {
      window.VelveStore.saveProducts(DEFAULT_PRODUCTS, true);
    }
    if (!localStorage.getItem(STORAGE_KEYS.ORDERS)) {
      window.VelveStore.saveOrders(DEFAULT_ORDERS, true);
    }
  } catch (e) {
    _memConfig = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    _memProducts = JSON.parse(JSON.stringify(DEFAULT_PRODUCTS));
    _memOrders = JSON.parse(JSON.stringify(DEFAULT_ORDERS));
  }

  // Automatically sync from Supabase Cloud on startup if configured
  if (window.VelveStore.isSupabaseConfigured()) {
    setTimeout(() => {
      window.VelveStore.syncFromCloud();
    }, 60);
  }
})();
