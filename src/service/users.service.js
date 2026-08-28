import { readData, writeData } from "../repository/readData.js";

export const getAllUsers = async () => {
  try {
    const data = await readData();
    return data.users;
  }
  catch (error) {
    console.error('Error fetching users:', error);
    throw error;
  }
}

export const getUserById = async (userId) => {
  try {
    const data = await readData();

    const user = data.users.find(user => user.id === parseInt(userId));
    return user || null;
  }
  catch (error) {
    console.error(`Error fetching user with ID ${userId}:`, error);
    throw error;
  }
}

export const createUser = async (userData) => {
  const data = await readData();
  const nextId = data.users.reduce((maxId, user) => Math.max(maxId, user.id), 0) + 1;
  const user = { id: nextId, ...userData };

  data.users.push(user);
  await writeData(data);
  return user;
}

export const updateUser = async (userId, userData) => {
  const data = await readData();
  const userIndex = data.users.findIndex(user => user.id === parseInt(userId));

  if (userIndex === -1) {
    return null;
  }

  const updatedUser = { id: data.users[userIndex].id, ...userData };
  data.users[userIndex] = updatedUser;
  await writeData(data);
  return updatedUser;
}

export const deleteUser = async (userId) => {
  const data = await readData();
  const userIndex = data.users.findIndex(user => user.id === parseInt(userId));

  if (userIndex === -1) {
    return null;
  }

  const [deletedUser] = data.users.splice(userIndex, 1);
  await writeData(data);
  return deletedUser;
}