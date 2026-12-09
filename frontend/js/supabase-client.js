/**
 * Srinivasa Textiles - Supabase Client & Cloud Sync Engine
 * Real-time cloud sync for products, orders, feedbacks, and subscribers.
 */

var SupabaseService = window.SupabaseService || class {
  constructor() {
    this.client = null;
    this.initialized = false;
    this.init();
  }

  init() {
    const config = window.SUPABASE_CONFIG;
    if (
      config &&
      config.SUPABASE_URL &&
      config.SUPABASE_ANON_KEY &&
      !config.SUPABASE_URL.includes("your-project-ref") &&
      !config.SUPABASE_ANON_KEY.includes("PASTE_YOUR_") &&
      !config.SUPABASE_ANON_KEY.includes("your_") &&
      typeof window.supabase !== "undefined"
    ) {
      try {
        // Validate JWT project ref matches SUPABASE_URL to avoid silent 401 errors
        if (config.SUPABASE_ANON_KEY.startsWith("eyJ")) {
          const parts = config.SUPABASE_ANON_KEY.split(".");
          if (parts.length === 3) {
            const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
            const urlMatch = config.SUPABASE_URL.match(/^https?:\/\/([a-z0-9-]+)\.supabase\.co/i);
            if (urlMatch && payload.ref && payload.ref !== urlMatch[1]) {
              console.warn(`⚠️ [Srinivasa Cloud] SUPABASE_ANON_KEY belongs to project "${payload.ref}", not "${urlMatch[1]}". Update js/supabase-config.js with the key for "${urlMatch[1]}".`);
              return;
            }
          }
        }
        this.client = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
        this.initialized = true;
        console.info("⚡ [Srinivasa Cloud] Supabase Database Connected Successfully to " + config.SUPABASE_URL);
      } catch (err) {
        console.warn("⚠️ [Srinivasa Cloud] Supabase Init Warning:", err.message);
      }
    }
  }

  isConfigured() {
    return this.initialized && this.client !== null;
  }

  // ==========================================
  // PRODUCTS SYNC (Catalog)
  // ==========================================
  async getProducts() {
    if (!this.isConfigured()) return null;
    try {
      const { data, error } = await this.client.from("products").select("*");
      if (error) throw error;
      if (!data || data.length === 0) return [];

      // Transform DB row into frontend product format
      return data.map(row => {
        const primaryImg = (Array.isArray(row.images) && row.images.length > 0 && row.images[0])
          ? row.images[0]
          : (row.image_url || row.image || row.mainImage || "assets/images/family_matching_combo.jpg");
        const imageList = Array.isArray(row.images) && row.images.length > 0
          ? row.images
          : (primaryImg ? [primaryImg] : ["assets/images/family_matching_combo.jpg"]);

        const titleVal = row.name || row.title || "Handcrafted Heritage Handloom";
        const priceVal = Number(row.price || row.priceINR || 0);
        const origPriceVal = Number(row.original_price || row.originalPriceINR || row.mrpINR || 0) || Math.round(priceVal * 1.3);
        const deptVal = row.department || "Women's Collection";

        return {
          id: row.id,
          title: titleVal,
          name: titleVal,
          subtitle: row.subtitle || row.description?.substring(0, 90) || `${row.fabric || 'Pure Silk'} handcrafted for ${deptVal}`,
          department: deptVal,
          category: row.category || "Silk Sarees",
          subCategory: row.category || "Silk Sarees",
          ageGroup: row.age_group || (deptVal.includes("Kids") ? "2 - 14 Years" : deptVal.includes("Infants") ? "0 - 2 Years" : "Adults"),
          fabric: row.fabric || "Pure Handloom Silk",
          priceINR: priceVal,
          price: priceVal,
          originalPriceINR: origPriceVal,
          mrpINR: origPriceVal,
          rating: row.rating || 4.9,
          reviewsCount: row.reviews_count || 128,
          inStock: (row.stock !== undefined ? Number(row.stock) > 0 : true),
          stockCount: (row.stock !== undefined ? Number(row.stock) : 10),
          stock: (row.stock !== undefined ? Number(row.stock) : 10),
          lowStockThreshold: 2,
          mainImage: primaryImg,
          image: primaryImg,
          image_url: primaryImg,
          images: imageList,
          gallery: imageList,
          colors: (Array.isArray(row.colors) && row.colors.length > 0) ? row.colors : [
            { name: "Signature Palette", hex: "#7A0C2E", image: primaryImg, code: "SIG-01" }
          ],
          weave: row.weave || "Traditional Pit-Loom Weave",
          zariType: row.zari || "Pure Gold Zari",
          occasion: row.occasion || "Wedding & Muhurtham",
          origin: row.origin || "Kanchipuram, Tamil Nadu",
          silkMarkCertified: row.silk_mark ?? true,
          handloomMarkCertified: row.handloom_mark ?? true,
          badges: ["✨ Silk Mark (SMOI) Certified"],
          safetyBadges: (deptVal.includes("Kids") || deptVal.includes("Infants")) ? ["🛡️ Soft Inner-Lining Guarantee"] : [],
          availableSizes: ["Standard", "Size 26 (4-5Y)", "Size 30 (6-8Y)", "Size 34 (9-11Y)", "Adult M/L"],
          hsnCode: row.hsn_code || "50072010",
          description: row.description || `Handcrafted ${titleVal} for ${deptVal} by Srinivasa Textiles master artisans.`
        };
      });
    } catch (err) {
      console.warn("Supabase getProducts error:", err.message);
      return null;
    }
  }

  _toDbProduct(product) {
    const primaryImg = product.mainImage || product.image || (Array.isArray(product.images) && product.images.length > 0 ? product.images[0] : (product.image_url || "assets/images/family_matching_combo.jpg"));
    const imgList = Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : (Array.isArray(product.gallery) && product.gallery.length > 0 ? product.gallery : [primaryImg]);

    const priceVal = Number(product.priceINR || product.price || 0);
    const mrpVal = Number(product.mrpINR || product.originalPriceINR || product.original_price || Math.round(priceVal * 1.3));

    return {
      id: product.id,
      name: product.title || product.name || "Handcrafted Heritage Textile",
      subtitle: product.subtitle || `${product.fabric || "Pure Silk"} Handloom Creation`,
      department: product.department || "Women's Collection",
      category: product.category || product.subCategory || "Silk Sarees",
      age_group: product.ageGroup || "Adults",
      fabric: product.fabric || "Kanchipuram Silk",
      price: priceVal,
      original_price: mrpVal,
      stock: product.stockCount ?? product.stock ?? 10,
      image_url: primaryImg,
      images: imgList,
      colors: Array.isArray(product.colors) ? product.colors : [],
      weave: product.weave || "Traditional Pit-Loom Weave",
      zari: product.zariType || product.zari || "Pure Gold Zari",
      occasion: product.occasion || "Wedding & Muhurtham",
      origin: product.origin || "Kanchipuram, Tamil Nadu",
      silk_mark: Boolean(product.silkMarkCertified ?? product.silkMark ?? true),
      handloom_mark: Boolean(product.handloomMarkCertified ?? product.handloomMark ?? true),
      is_featured: Boolean(product.isFeatured ?? false),
      rating: Number(product.rating || 4.9),
      reviews_count: Number(product.reviewsCount || product.reviewCount || 1),
      hsn_code: product.hsnCode || "50072010",
      description: product.description || `Newly added ${product.title || product.name || "creation"} for ${product.department || "Family"} handcrafted by Srinivasa Textiles master artisans.`
    };
  }

  async upsertProduct(product) {
    if (!this.isConfigured() || !product || !product.id) return null;
    try {
      const dbProduct = this._toDbProduct(product);
      const { data, error } = await this.client.from("products").upsert([dbProduct], { onConflict: "id" });
      if (error) throw error;
      return data || true;
    } catch (err) {
      console.warn("Supabase upsertProduct error:", err.message);
      return null;
    }
  }

  async deleteProduct(id) {
    if (!this.isConfigured() || !id) return null;
    try {
      const { error } = await this.client.from("products").delete().eq("id", id);
      if (error) throw error;
      return true;
    } catch (err) {
      console.warn("Supabase deleteProduct error:", err.message);
      return false;
    }
  }

  async seedInitialCatalog(catalogList) {
    if (!this.isConfigured()) {
      return { success: false, message: "Supabase not configured. Please check your credentials in js/supabase-config.js." };
    }
    try {
      const formatted = (catalogList || []).filter(p => p && p.id).map(p => this._toDbProduct(p));
      if (formatted.length === 0) return { success: true, count: 0, message: "No products to sync." };

      const { data, error } = await this.client.from("products").upsert(formatted, { onConflict: "id" });
      if (error) throw error;
      return { success: true, count: formatted.length, message: `${formatted.length} products synced to Supabase.`, data };
    } catch (err) {
      return { success: false, message: err.message };
    }
  }

  // ==========================================
  // COUPONS & OFFERS SYNC (Live Rows)
  // ==========================================
  _toDbCoupon(coupon, includeExtended = true) {
    const cleanCode = String(coupon.code || "").trim().toUpperCase();
    const validUntilRaw = String(coupon.validUntil || coupon.valid_until || "").trim();
    const row = {
      id: coupon.id || `cp-${cleanCode.toLowerCase()}`,
      code: cleanCode,
      discount_percent: Number(coupon.discountPercent ?? coupon.discount_percent ?? 0),
      max_discount: coupon.maxDiscount !== null && coupon.maxDiscount !== undefined && coupon.maxDiscount !== ""
        ? Number(coupon.maxDiscount)
        : null,
      min_order_value: Number(coupon.minOrderValue ?? coupon.min_order_value ?? 0),
      is_active: (coupon.isActive === false || coupon.is_active === 0 || coupon.is_active === false) ? 0 : 1,
      valid_until: /^\d{4}-\d{2}-\d{2}$/.test(validUntilRaw) ? validUntilRaw : null,
      badge: String(coupon.badge || "Festive Discount").trim(),
      title: String(coupon.title || `${cleanCode} Privilege`).trim(),
      description: String(coupon.description || "").trim()
    };
    if (includeExtended) {
      row.discount_type = (coupon.discountType || coupon.discount_type) === "flat" ? "flat" : "percent";
      row.discount_amount = Number(coupon.discountAmount ?? coupon.discount_amount ?? 0);
      row.usage_count = Number(coupon.usageCount ?? coupon.usage_count ?? 0);
      row.updated_at = new Date().toISOString();
    }
    return row;
  }

  _fromDbCoupon(row) {
    const discountType = row.discount_type === "flat" || (Number(row.discount_amount || 0) > 0 && Number(row.discount_percent || 0) === 0)
      ? "flat"
      : "percent";
    return {
      id: row.id,
      code: String(row.code || "").toUpperCase(),
      badge: row.badge || "",
      title: row.title || `${row.code} Special Offer`,
      discountType,
      discountPercent: Number(row.discount_percent || 0),
      discountAmount: Number(row.discount_amount || 0),
      minOrderValue: Number(row.min_order_value || 0),
      maxDiscount: row.max_discount !== null && row.max_discount !== undefined ? Number(row.max_discount) : null,
      validUntil: row.valid_until || "",
      isActive: row.is_active !== 0 && row.is_active !== false,
      description: row.description || "",
      usageCount: Number(row.usage_count || 0),
      createdAt: row.created_at || new Date().toISOString(),
      updatedAt: row.updated_at || row.created_at || new Date().toISOString()
    };
  }

  async getCoupons() {
    if (!this.isConfigured()) return null;
    try {
      const { data, error } = await this.client.from("coupons").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      if (!data || data.length === 0) return [];
      return data.map(r => this._fromDbCoupon(r));
    } catch (err) {
      console.warn("Supabase getCoupons error:", err.message);
      return null;
    }
  }

  async upsertCoupon(coupon) {
    if (!this.isConfigured() || !coupon || !coupon.code) return null;
    try {
      const dbCoupon = this._toDbCoupon(coupon, true);
      let { data, error } = await this.client.from("coupons").upsert([dbCoupon], { onConflict: "code" });
      if (error && /column|schema cache/i.test(error.message || "")) {
        const legacyCoupon = this._toDbCoupon(coupon, false);
        const retry = await this.client.from("coupons").upsert([legacyCoupon], { onConflict: "code" });
        data = retry.data;
        error = retry.error;
      }
      if (error) throw error;
      return data || true;
    } catch (err) {
      console.warn("Supabase upsertCoupon error:", err.message);
      return null;
    }
  }

  async deleteCoupon(id, code = "") {
    if (!this.isConfigured() || (!id && !code)) return null;
    try {
      if (id) {
        const { error } = await this.client.from("coupons").delete().eq("id", id);
        if (error) throw error;
      }
      if (code) {
        await this.client.from("coupons").delete().eq("code", String(code).trim().toUpperCase());
      }
      return true;
    } catch (err) {
      console.warn("Supabase deleteCoupon error:", err.message);
      return false;
    }
  }

  async seedInitialCoupons(couponsList) {
    if (!this.isConfigured()) return { success: false };
    try {
      const list = (couponsList || []).filter(c => c && c.code);
      if (list.length === 0) return { success: true, count: 0 };
      let rows = list.map(c => this._toDbCoupon(c, true));
      let { error } = await this.client.from("coupons").upsert(rows, { onConflict: "code" });
      if (error && /column|schema cache/i.test(error.message || "")) {
        rows = list.map(c => this._toDbCoupon(c, false));
        const retry = await this.client.from("coupons").upsert(rows, { onConflict: "code" });
        error = retry.error;
      }
      if (error) throw error;
      return { success: true, count: rows.length };
    } catch (err) {
      console.warn("Supabase seedInitialCoupons error:", err.message);
      return { success: false, message: err.message };
    }
  }

  // ==========================================
  // ORDERS SYNC & DIRECT UPI VERIFICATION WITH REALTIME
  // ==========================================
  async getOrders() {
    if (!this.isConfigured()) return null;
    try {
      const { data, error } = await this.client.from("orders").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      if (!data || data.length === 0) return null;

      return data.map(row => ({
        orderId: row.order_id || row.order_number || row.id || row.orderId,
        id: row.id || row.order_id || row.order_number,
        date: row.date || (row.created_at ? row.created_at.replace("T", " ").slice(0, 16) : new Date().toISOString().slice(0, 16)),
        customer: row.customer || {
          name: row.customer_name || row.customer?.name || "Valued Customer",
          email: row.email || row.customer_email || row.customer?.email || "",
          phone: row.mobile_number || row.customer_phone || row.customer?.phone || "",
          address: row.shipping_address || row.customer?.address || ""
        },
        items: Array.isArray(row.cart_items) ? row.cart_items : (Array.isArray(row.items) ? row.items : []),
        cart_items: Array.isArray(row.cart_items) ? row.cart_items : (Array.isArray(row.items) ? row.items : []),
        totalAmountINR: Number(row.total_amount ?? row.amount ?? row.total_amount_inr ?? row.totalAmountINR ?? 0),
        total_amount: Number(row.total_amount ?? row.amount ?? row.total_amount_inr ?? row.totalAmountINR ?? 0),
        paymentMethod: row.payment_method || row.paymentMethod || "UPI",
        payment_method: row.payment_method || row.paymentMethod || "UPI",
        upi_ref_no: row.upi_ref_no || row.utr_number || row.transactionId || "",
        utr_number: row.utr_number || row.upi_ref_no || "",
        transactionId: row.upi_ref_no || row.utr_number || row.transactionId || "",
        status: row.status || (row.payment_status === "paid" ? "paid" : "pending"),
        paymentStatus: row.payment_status || row.paymentStatus || "pending",
        payment_status: row.payment_status || row.paymentStatus || "pending",
        fulfillmentStatus: row.fulfillment_status || row.order_status || row.fulfillmentStatus || "Pending Dispatch",
        courier: row.courier || row.shipping_carrier || "BlueDart Express",
        trackingNumber: row.tracking_number || row.trackingNumber || ("TRK" + Math.floor(10000000 + Math.random() * 90000000)),
        notes: row.notes || ""
      }));
    } catch (err) {
      console.warn("Supabase getOrders error:", err.message);
      return null;
    }
  }

  /**
   * Step 1: Create a Pending Order in Supabase when opening checkout
   * Status starts as 'pending' with locked checkout button.
   */
  async createPendingOrder(orderData) {
    const orderId = orderData.order_id || orderData.orderId || ("ST-ORD-" + new Date().getFullYear() + "-" + Math.floor(1000 + Math.random() * 9000));
    const customerName = orderData.customer_name || orderData.customer?.name || "Valued Customer";
    const mobileNumber = orderData.mobile_number || orderData.customer?.phone || "";
    const shippingAddress = orderData.shipping_address || orderData.customer?.address || "";
    const email = orderData.email || orderData.customer?.email || "";
    const totalAmount = Number(orderData.total_amount ?? orderData.amount ?? orderData.totalAmountINR ?? orderData.totalINR ?? 0);
    const cartItems = Array.isArray(orderData.cart_items) ? orderData.cart_items : (Array.isArray(orderData.items) ? orderData.items : []);

    const dbPayload = {
      order_id: orderId,
      order_number: orderId,
      customer_name: customerName,
      customer_email: email,
      email: email,
      customer_phone: mobileNumber,
      mobile_number: mobileNumber,
      shipping_address: shippingAddress,
      city: orderData.city || orderData.customer?.city || "Chennai",
      state: orderData.state || orderData.customer?.state || "Tamil Nadu",
      pincode: orderData.pincode || orderData.customer?.pincode || "600001",
      subtotal: Number(orderData.subtotalINR ?? orderData.subtotal ?? totalAmount),
      discount: Number(orderData.discountINR ?? orderData.discount ?? 0),
      tax: Number(orderData.gstINR ?? orderData.tax ?? 0),
      shipping_fee: Number(orderData.shippingINR ?? orderData.shippingFee ?? 0),
      amount: totalAmount,
      total_amount: totalAmount,
      currency: orderData.currency || "INR",
      payment_method: orderData.paymentMethod || orderData.payment_method || "UPI",
      status: orderData.status || "pending",
      payment_status: orderData.payment_status || orderData.paymentStatus || "pending",
      utr_number: orderData.utr_number || orderData.utrNumber || "",
      upi_ref_no: orderData.upi_ref_no || orderData.utr_number || "",
      cart_items: cartItems,
      order_status: orderData.fulfillmentStatus || "Pending Dispatch",
      fulfillment_status: orderData.fulfillmentStatus || "Pending Dispatch",
      courier: orderData.courier || "BlueDart Express",
      shipping_carrier: orderData.courier || "BlueDart Express",
      tracking_number: orderData.trackingNumber || ("TRK" + Math.floor(10000000 + Math.random() * 90000000)),
      notes: orderData.notes || ""
    };

    if (!this.isConfigured()) {
      console.info("⚡ [Local Mode] Supabase not connected. Created pending order locally:", orderId);
      return { success: true, localOnly: true, data: dbPayload, orderId };
    }

    try {
      const { data, error } = await this.client
        .from("orders")
        .upsert([dbPayload], { onConflict: "order_id" })
        .select();

      if (error) throw error;
      console.info("⚡ [Supabase Cloud] Pending Order created for Realtime monitoring:", orderId);
      return { success: true, data: data ? data[0] : dbPayload, orderId };
    } catch (err) {
      console.warn("⚠️ Supabase createPendingOrder warning:", err.message);
      return { success: true, error: err.message, data: dbPayload, orderId };
    }
  }

  /**
   * Step 2: Supabase Realtime Listener (postgres_changes on orders table)
   * Broadcasts directly to client as soon as status becomes 'paid'.
   */
  subscribeToOrderPayment(orderId, onPaidCallback) {
    if (!this.isConfigured()) {
      console.info("⚡ [Supabase Realtime] Local simulation mode for order:", orderId);
      return null;
    }

    try {
      console.info(`⚡ [Supabase Realtime] Initializing channel listener for Order: ${orderId}`);

      const channel = this.client
        .channel(`order-status-${orderId}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "orders",
            filter: `order_id=eq.${orderId}`
          },
          (payload) => {
            console.info("⚡ [Supabase Realtime] postgres_changes UPDATE received:", payload);
            const newRow = payload.new || {};
            const isPaid = (newRow.status === "paid" || newRow.payment_status === "paid" || newRow.payment_status === "VERIFIED");
            if (isPaid && typeof onPaidCallback === "function") {
              onPaidCallback(newRow);
            }
          }
        )
        .subscribe((status) => {
          console.info(`⚡ [Supabase Realtime] Channel status for order ${orderId}: ${status}`);
        });

      return channel;
    } catch (err) {
      console.warn("⚠️ Supabase Realtime subscription error:", err.message);
      return null;
    }
  }

  /**
   * Step 3: Payment Gateway Webhook / Simulated Settlement Trigger
   * Updates order status to 'paid' in Supabase -> Immediately triggers Realtime WebSocket broadcast!
   */
  async updateOrderToPaid(orderId, customUtr = null) {
    const utr = customUtr || `UPI/HDFC/TXN-${Math.floor(100000000000 + Math.random() * 900000000000)}`;

    if (!this.isConfigured()) {
      console.info("⚡ [Local Mode] Order marked as paid:", orderId, utr);
      return { success: true, localOnly: true, orderId, utrNumber: utr };
    }

    try {
      const { data, error } = await this.client
        .from("orders")
        .update({
          status: "paid",
          payment_status: "paid",
          utr_number: utr,
          upi_ref_no: utr
        })
        .eq("order_id", orderId)
        .select();

      if (error) throw error;
      console.info("⚡ [Supabase Webhook] Successfully updated order to 'paid' in Supabase:", orderId, utr);
      return { success: true, data: data ? data[0] : null, utrNumber: utr };
    } catch (err) {
      console.warn("⚠️ Supabase updateOrderToPaid error:", err.message);
      return { success: false, error: err.message, utrNumber: utr };
    }
  }

  unsubscribeChannel(channel) {
    if (channel && this.client) {
      try {
        this.client.removeChannel(channel);
      } catch (e) {
        console.warn("Channel cleanup:", e.message);
      }
    }
  }

  async verifyAndSaveUpiOrder(orderData) {
    return this.createPendingOrder(orderData);
  }

  async saveOrder(order) {
    const payStat = order.paymentStatus || order.payment_status || "Paid";
    const normStatus = payStat.toLowerCase().includes("paid") || payStat.toLowerCase().includes("verified") ? "paid" : "pending";
    return this.createPendingOrder({
      ...order,
      status: order.status || normStatus,
      payment_status: payStat
    });
  }

  async updatePaymentStatus(orderId, newPaymentStatus) {
    if (!this.isConfigured()) return null;
    try {
      const normStatus = String(newPaymentStatus).toLowerCase().includes("verified") || String(newPaymentStatus).toLowerCase().includes("paid") ? "paid" : String(newPaymentStatus).toLowerCase();
      const { data, error } = await this.client
        .from("orders")
        .update({ payment_status: newPaymentStatus, status: normStatus })
        .eq("order_id", orderId);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn("Supabase updatePaymentStatus error:", err.message);
      return null;
    }
  }

  async updateOrderStatus(orderId, newStatus) {
    if (!this.isConfigured()) return null;
    try {
      const { data, error } = await this.client
        .from("orders")
        .update({ fulfillment_status: newStatus, order_status: newStatus })
        .eq("order_id", orderId);
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn("Supabase updateOrderStatus error:", err.message);
      return null;
    }
  }

  // ==========================================
  // FEEDBACKS & REVIEWS SYNC
  // ==========================================
  async getFeedbacks() {
    if (!this.isConfigured()) return null;
    try {
      const { data, error } = await this.client.from("feedbacks").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data.map(f => ({
        id: f.id,
        author: f.author || f.customer_name || "Patron Customer",
        name: f.author || f.customer_name || "Patron Customer",
        location: f.location || f.customer_location || "Chennai, Tamil Nadu",
        rating: Number(f.rating || 5),
        softnessScore: f.softness_score || "10/10 (Feather Soft)",
        title: f.title || "Patron Review",
        comment: f.comment || "",
        dept: f.dept || "Handloom Silk",
        verifiedBuyer: f.verified ?? true,
        verified: f.verified ?? true,
        date: f.created_at ? f.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10)
      }));
    } catch (err) {
      console.warn("Supabase getFeedbacks error:", err.message);
      return null;
    }
  }

  async saveFeedback(feedback) {
    if (!this.isConfigured()) return null;
    try {
      const fbId = feedback.id || `REV-${Date.now().toString().slice(-6)}`;
      const softVal = typeof feedback.softnessScore === "number"
        ? feedback.softnessScore
        : parseInt(String(feedback.softnessScore || "10"), 10) || 10;

      const dbFeedback = {
        id: fbId,
        author: feedback.author || feedback.name || feedback.customer_name || "Patron Customer",
        location: feedback.location || feedback.customer_location || "Chennai, Tamil Nadu",
        rating: Number(feedback.rating || 5),
        softness_score: softVal,
        title: feedback.title || (feedback.dept ? `${feedback.dept} Feedback` : "Patron Review"),
        comment: feedback.comment || feedback.message || "Exceptional silk quality",
        dept: feedback.dept || "Handloom Silk",
        verified: feedback.verifiedBuyer ?? feedback.verified ?? true
      };

      const { data, error } = await this.client.from("feedbacks").upsert([dbFeedback], { onConflict: "id" });
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn("Supabase saveFeedback error:", err.message);
      return null;
    }
  }

  // ==========================================
  // SUBSCRIBERS SYNC
  // ==========================================
  async saveSubscriber(subOrEmail) {
    if (!this.isConfigured()) return null;
    try {
      const isObj = subOrEmail && typeof subOrEmail === "object";
      const subId = (isObj && subOrEmail.id) ? subOrEmail.id : `SUB-${Date.now().toString().slice(-6)}`;
      const dbSubscriber = {
        id: subId,
        product_id: (isObj && subOrEmail.productId) ? String(subOrEmail.productId) : "GENERAL",
        product_title: (isObj && subOrEmail.productTitle) ? String(subOrEmail.productTitle) : "Srinivasa Heritage Circle",
        customer_name: (isObj && subOrEmail.customerName) ? String(subOrEmail.customerName) : "Valued Patron",
        phone: (isObj && subOrEmail.phone) ? String(subOrEmail.phone) : "",
        email: isObj ? (subOrEmail.email || "") : String(subOrEmail || ""),
        size: (isObj && (subOrEmail.preferredColor || subOrEmail.size)) ? String(subOrEmail.preferredColor || subOrEmail.size) : "",
        status: (isObj && subOrEmail.status) ? String(subOrEmail.status) : "Pending Alert"
      };

      const { data, error } = await this.client.from("subscribers").upsert([dbSubscriber], { onConflict: "id" });
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn("Supabase saveSubscriber error:", err.message);
      return null;
    }
  }

  // ==========================================
  // SUPABASE STORAGE IMAGE UPLOAD (product-images bucket)
  // ==========================================
  async uploadProductImage(dataUrlOrBlob, filename = "product.jpg") {
    if (!this.isConfigured()) return null;
    try {
      let blob = dataUrlOrBlob;
      if (typeof dataUrlOrBlob === "string" && dataUrlOrBlob.startsWith("data:")) {
        const res = await fetch(dataUrlOrBlob);
        blob = await res.blob();
      }
      const cleanName = String(filename || "product.jpg").replace(/[^a-zA-Z0-9._-]/g, "_");
      const ext = cleanName.includes(".") ? cleanName.split(".").pop().toLowerCase() : "jpg";
      const path = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { error } = await this.client.storage
        .from("product-images")
        .upload(path, blob, { upsert: true, contentType: blob.type || "image/jpeg" });

      if (error) throw error;
      const { data: urlData } = this.client.storage.from("product-images").getPublicUrl(path);
      return urlData && urlData.publicUrl ? urlData.publicUrl : null;
    } catch (err) {
      console.warn("Supabase Storage upload notice:", err.message);
      return null;
    }
  }

  async saveBulkOrder(order) {
    if (!this.isConfigured() || !order || !order.bulkOrderId) return null;
    try {
      const row = {
        id: order.bulkOrderId,
        bulk_order_id: order.bulkOrderId,
        institution_name: order.clientCompany || "Wholesale Partner",
        contact_person: order.contactPerson || "Proprietor",
        phone: order.phone || "",
        email: order.email || "",
        package_title: order.itemsDescription || order.orderType || "Wholesale Package",
        category: order.orderType || "Wholesale",
        total_units: Number(order.totalPieces || 1),
        total_amount: Number(order.totalAmountINR || 0),
        status: order.orderStatus || "Under Production"
      };
      const { data, error } = await this.client.from("bulk_orders").upsert([row], { onConflict: "bulk_order_id" });
      if (error) throw error;
      return data || true;
    } catch (err) {
      console.warn("Supabase saveBulkOrder error:", err.message);
      return null;
    }
  }

  async updateBulkOrderStatus(bulkOrderId, newStatus) {
    if (!this.isConfigured() || !bulkOrderId) return null;
    try {
      const { error } = await this.client.from("bulk_orders").update({ status: newStatus }).eq("bulk_order_id", bulkOrderId);
      if (error) throw error;
      return true;
    } catch (err) {
      console.warn("Supabase updateBulkOrderStatus error:", err.message);
      return false;
    }
  }

  subscribeRealtime(handlers = {}) {
    if (!this.isConfigured() || this._realtimeChannel) return null;
    try {
      const ch = this.client.channel("st_live_db_changes");
      ["products", "coupons", "orders", "store_state"].forEach((tableName) => {
        ch.on(
          "postgres_changes",
          { event: "*", schema: "public", table: tableName },
          (payload) => {
            if (tableName === "products" && typeof handlers.onProductsChange === "function") {
              handlers.onProductsChange(payload);
            } else if (tableName === "coupons" && typeof handlers.onCouponsChange === "function") {
              handlers.onCouponsChange(payload);
            } else if (tableName === "orders" && typeof handlers.onOrdersChange === "function") {
              handlers.onOrdersChange(payload);
            } else if (tableName === "store_state" && typeof handlers.onStateChange === "function") {
              handlers.onStateChange(payload);
            }
          }
        );
      });
      ch.subscribe();
      this._realtimeChannel = ch;
      return ch;
    } catch (err) {
      console.warn("Supabase Realtime subscribe note:", err.message);
      return null;
    }
  }

  // ==========================================
  // FESTIVE CAMPAIGN REALTIME SYNC
  // ==========================================
  async syncFestiveCampaign(campaign) {
    if (!this.isConfigured()) return null;
    try {
      // Broadcast over Supabase Realtime Channel if available
      const channel = this.client.channel("st_festive_realtime");
      await channel.send({
        type: "broadcast",
        event: "FESTIVE_CAMPAIGN_UPDATED",
        payload: campaign
      });
      return true;
    } catch (err) {
      console.warn("Supabase syncFestiveCampaign note:", err.message);
      return null;
    }
  }
};

window.SupabaseService = SupabaseService;
if (!window.supabaseService) {
  window.supabaseService = new SupabaseService();
}
