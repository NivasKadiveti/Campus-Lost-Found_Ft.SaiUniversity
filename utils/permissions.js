// utils/permissions.js - small helpers for ownership checks
const idOf = (ref) => String(ref && ref._id ? ref._id : ref);

const isOwner = (item, user) => idOf(item.createdBy) === String(user._id);
const isOwnerOrAdmin = (item, user) => user.role === 'admin' || isOwner(item, user);

module.exports = { isOwner, isOwnerOrAdmin };
