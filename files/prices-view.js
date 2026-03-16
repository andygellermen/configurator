var prices = new Vue({
  delimiters: ['${', '}'],
  el: '#prices-container',
  data: {
    main_data: {
      id: null,
      title: null,
      price: 0,
      has_main_data: false,
    },
    vat: 0,
    accessories: [],
    additional_costs: [],
    vat_active: true,
    isValidConfiguration: true
  },
  computed: {
    hasAccessoryWithoutPrice: function() {
      return this.accessories.some(accessory =>
        !accessory.price ||
        accessory.price == 0 ||
        accessory.price == '0' ||
        accessory.price == '0,00' ||
        accessory.price == '0.00'
      );
    },
    total_all_prices: function () {
      var that = this;
      var shouldRoundPerItem = this.shouldCalculateExclFromIncl();

      // Calculate main item price with per-item rounding for non-euro
      var mainPrices = this.calculateItemPrices(this.main_data.price_calc || 0, shouldRoundPerItem);
      var total_price = mainPrices.price;

      // Accessories
      this.accessories.forEach(function (accessory) {
        var accessoryPrices = that.calculateItemPrices(accessory.price_calc || 0, shouldRoundPerItem);
        total_price += accessoryPrices.price;
      });

      // Additional costs
      this.additional_costs.forEach(function (additional_cost) {
        var cost = additional_cost.value || 0;
        if (typeof cost === 'string') {
          cost = that.parsePrice(cost);
        }
        var costPrices = that.calculateItemPrices(cost, shouldRoundPerItem);
        total_price += costPrices.price;
      });

      return isNaN(total_price) ? 0 : total_price;
    },
    total_all_prices_incl: function () {
      var that = this;
      var shouldRoundPerItem = this.shouldCalculateExclFromIncl();

      // Calculate main item price incl with per-item rounding for non-euro
      var mainPrices = this.calculateItemPrices(this.main_data.price_calc || 0, shouldRoundPerItem);
      var total_incl = mainPrices.price_incl;

      // Accessories
      this.accessories.forEach(function (accessory) {
        var accessoryPrices = that.calculateItemPrices(accessory.price_calc || 0, shouldRoundPerItem);
        total_incl += accessoryPrices.price_incl;
      });

      // Additional costs
      this.additional_costs.forEach(function (additional_cost) {
        var cost = additional_cost.value || 0;
        if (typeof cost === 'string') {
          cost = that.parsePrice(cost);
        }
        var costPrices = that.calculateItemPrices(cost, shouldRoundPerItem);
        total_incl += costPrices.price_incl;
      });

      return isNaN(total_incl) ? 0 : total_incl;
    },
    price_in_tab: function () {
      var total_price = this.vat_active ? this.total_all_prices_incl : this.total_all_prices;

      var formatted_total_price = Number(total_price).toLocaleString("nl-NL", {minimumFractionDigits: 2});
      total_price_split = formatted_total_price.split(',');
      return total_price_split[0] + ',<sup>' + total_price_split[1] + '</sup>';
    },
    rounded_total_price: function () {
      return this.total_all_prices_incl.toFixed(2);
    },
    total_vat: function () {
      return this.total_all_prices_incl - this.total_all_prices;
    },
    vat_display: function () {
      return vat_display = this.vat * 100;
    }
  },
  methods: {
    parsePrice: function (price) {
      if (typeof price === 'number') return isNaN(price) ? 0 : price;
      if (!price) return 0;

      // Dutch/German format (1.234,56) vs standard (1234.56)
      var num = String(price).includes(',')
        ? parseFloat(String(price).replace(/\./g, '').replace(',', '.'))
        : parseFloat(price);

      return isNaN(num) ? 0 : num;
    },
    showPrice: function (price) {
      // Make sure we get a string.
      if (typeof price !== 'string') {
        price = price.toString();
      }

      if (!price.includes(',')) {
        price = Number(price).toLocaleString("nl-NL", {minimumFractionDigits: 2});
      }
      return price;
    },
    setPrice: function (specs) {
      this.resetPrices();

      if (specs.main_item.id) {
        this.main_data.has_main_data = true;
        this.main_data.id = specs.main_item.id.value;
        this.main_data.title = specs.main_item.type_description.value;
        this.main_data.price = specs.main_item.price.value;
        this.main_data.price_calc = this.parsePrice(specs.main_item.price.value);
        this.vat = specs.main_item.vat.value;
        this.additional_costs = specs.main_item.additional_costs.value;
      }

      var that = this;
      if (specs.accessories) {
        specs.accessories.forEach(function (accessory) {
          // Do not display the main trailer in accessories
          if (that.main_data && (accessory.item_code.value === that.main_data.id) ) {
            return;
          }
          var accessory_obj = {};
          if (accessory.price.value === '') {
            accessory_obj.price = that.showPrice('0,00');
            accessory_obj.price_calc = that.parsePrice('0,00');
          }
          else {
            accessory_obj.price = that.showPrice(accessory.price.value);
            accessory_obj.price_calc = that.parsePrice(accessory.price.value);
          }
          accessory_obj.title = accessory.type_description.value;
          accessory_obj.item_code = accessory.item_code.value;
          if (accessory.short_discription?.title !== '') {
            accessory_obj.title = accessory.short_discription?.value;
          }
          that.accessories.push(accessory_obj);
        });
      }
    },
    shouldCalculateExclFromIncl: function() {
      // Non-euro countries that require excl. price calculation from incl. price
      // - cs: Czech Republic
      // - da: Denmark
      // - gsw-berne: Switzerland German
      // - fr-ch: Switzerland French
      const lang = document.documentElement.lang || '';
      const nonEuroLanguages = ['cs', 'da', 'gsw-berne', 'fr-ch'];
      return nonEuroLanguages.includes(lang);
    },
    /**
     * Calculate item prices with per-item rounding for non-euro countries.
     *
     * @param {number} priceExcl - The excl. VAT price (after exchange rate)
     * @param {boolean} roundPerItem - Whether to apply per-item rounding
     * @returns {object} Object with price (excl.) and price_incl keys
     */
    calculateItemPrices: function (priceExcl, roundPerItem) {
      // Calculate incl. price: price * (1 + VAT)
      var priceIncl = priceExcl * (1 + this.vat);

      if (roundPerItem) {
        // Non-euro countries: Round up incl. price to next multiple of 5
        priceIncl = Math.ceil(priceIncl / 5) * 5;
        // Calculate excl. price from rounded incl. price, round to 2 decimals
        priceExcl = Math.round((priceIncl / (1 + this.vat)) * 100) / 100;
      } else {
        // euro countries: Round to incl. price to nearest multiple of 5
        priceIncl = Math.round(priceIncl / 5) * 5;
      }

      return {
        price: priceExcl,
        price_incl: priceIncl
      };
    },
    setVatPrice: function (price) {
      price = prices.parsePrice(price);
      var shouldRoundPerItem = this.shouldCalculateExclFromIncl();
      var itemPrices = this.calculateItemPrices(price, shouldRoundPerItem);

      if (prices.vat_active) {
        // Show incl. price
        return prices.showPrice(itemPrices.price_incl.toString());
      }
      // Show excl. price (calculated from rounded incl. for non-euro)
      return prices.showPrice(itemPrices.price.toString());
    },
    setValidConfiguration: function (isValid) {
      this.isValidConfiguration = isValid;
    },
    getValidConfiguration: function () {
      return this.isValidConfiguration;
    },
    setVatActive: function (value) {
      this.vat_active = value;
    },
    resetPrices: function () {
      this.main_data.title = null;
      this.main_data.price = 0;
      this.main_data.price_calc = 0;
      this.main_data.has_main_data = false;
      this.vat = 0;
      this.accessories = [];
      this.additional_costs = [];
      this.isValidConfiguration = true;
    },
    copyToClipBoard: function() {
      var el = document.createElement('textarea');
      el.value = this.main_data.id;
      el.setAttribute('readonly', '');
      el.style = {position: 'absolute', left: '-9999px'};
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
  }
});
