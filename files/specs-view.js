Vue.component('specs-row', {
  props: ['spec'],
  template: '<div><strong>{{ spec.title }}</strong><span>{{ spec.value }}</span></div>'
});

var specs = new Vue({
  delimiters: ['${', '}'],
  el: '#specs-container',
  data: {
    specs: [],
    keys: [],
    isValidConfiguration: true
  },
  methods: {
    setSpecs: function (specs) {
      if (specs['axles'] !== undefined && parseInt(specs['axles'].value) >= 1) {
        this.specs = specs;
      }
    },
    setValidConfiguration: function (isValid) {
      this.isValidConfiguration = isValid;
    },
    isValidConfiguration: function () {
      return this.isValidConfiguration;
    },
    setKeys: function (keys) {
      this.keys = keys;
    },
    getKeys: function () {
      return this.keys;
    },
    resetSpecs: function () {
      this.specs = [];
      this.keys = [];
      this.validConfiguration = true;
    },
    copyToClipBoard: function() {
      var el = document.createElement('textarea');
      el.value = this.spec_id;
      el.setAttribute('readonly', '');
      el.style = {position: 'absolute', left: '-9999px'};
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
  },
  computed: {
    spec_id: function() {
      if (this.specs.length === 0) {
        return '';
      }
      return this.specs.id.value;
    }
  }
});
