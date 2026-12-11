export const mockupFonts = ['Segoe UI', 'Arial', 'Verdana', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Impact', 'Courier New'];
export const viewLabels = { front: 'Front', back: 'Back', side: 'Side', frontFlat: 'Front flat', backFlat: 'Back flat' };
export function garmentViews(product, colorCode) {
    const color = product.colors.find(c => c.code === colorCode);
    const photos = color?.views || {};
    const views = {};
    // Use garment-only flat views. Do not substitute model photos.
    // The supplier's primary product image is a garment-only image, unlike the
    // explicitly named *Model fields. Use it if the flat front angle is absent.
    const front = photos.frontFlat || color?.image || product.image;
    const back = photos.backFlat;
    if (front)
        views.front = front;
    if (back)
        views.back = back;
    return views;
}
export const mockupLimit = 8 * 1024 * 1024;
