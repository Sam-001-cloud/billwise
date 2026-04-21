export type DatasetGroundTruthItem = {
  item: string;
  amount: number;
  category: string;
};

export type DatasetBill = {
  bill_id: string;
  text: string;
  ground_truth: DatasetGroundTruthItem[];
};

export type DatasetFile = {
  description?: string;
  bills: DatasetBill[];
};
