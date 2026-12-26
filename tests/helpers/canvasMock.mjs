export function createCanvasMock(width = 128, height = 128) {
  const operations = [];
  const target = {
    globalAlpha: 1,
    lineWidth: 1,
    measureText(text) {
      return { width: String(text).length * 12 };
    }
  };
  const context = new Proxy(target, {
    get(object, property) {
      if (property in object) {
        return object[property];
      }
      return (...args) => {
        operations.push({ name: property, args });
      };
    },
    set(object, property, value) {
      object[property] = value;
      return true;
    }
  });
  return {
    width,
    height,
    operations,
    getContext(type) {
      return type === '2d' ? context : null;
    }
  };
}
