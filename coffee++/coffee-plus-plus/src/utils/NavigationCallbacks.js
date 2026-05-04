// src/utils/NavigationCallbacks.js
let callbacks = {
  addListing: null,
  editListing: null,
};

export function setAddListingCallback(fn) {
  callbacks.addListing = fn;
}

export function getAddListingCallback() {
  return callbacks.addListing;
}

export function setEditListingCallback(fn) {
  callbacks.editListing = fn;
}

export function getEditListingCallback() {
  return callbacks.editListing;
}
