

import api from "./api";
export const API_URL = import.meta.env.VITE_POST_URL;

const getAllExamplePaginate = async () => {
  return await api.get(API_URL);
};
const getExampleById = async (id) => {
  return await api.get(API_URL + "/" + id);
};

const updateExample = async (id, post) => {
  return await api.put(`${API_URL}/${id}`, post);
};
const deleteExample = async (id) => {
  return await api.delete(`${API_URL}/${id}`);
};

const ExampleService = {
 getAllExamplePaginate,
 getExampleById ,
 updateExample,
 deleteExample
};

export default ExampleService;