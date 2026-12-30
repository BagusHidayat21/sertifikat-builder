import { TextLayerConfig } from "@/types/template-layout";

export interface TextLayer extends TextLayerConfig {
  isEditing?: boolean;
  isDragging?: boolean;
}

export const DUMMY_DATA = {
  name: "John Doe",
  certificate_no: "251102000",
  check_number: "VSDFFESZV3",
  verify_url: "certivo.cloud/verify/VSDFFESZV3",
  issue_date: "30 October 2025",
  expired_date: "30 October 2028",
  description: "For outstanding achievement",
};
