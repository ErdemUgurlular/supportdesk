export const ticketFormElements = [
  {
    id: "title",
    name: "title",
    title: "Ticket Title",
    type: "text",
    placeholder: "Briefly describe your issue",
    maxLength: 150,
  },
  {
    id: "description",
    name: "description",
    title: "Description",
    type: "textarea",
    placeholder:
      "Explain your problem in detail. Include any error messages or relevant information.",
    rows: 6,
    maxLength: 5000,
  },
  {
    id: "priority",
    name: "priority",
    title: "Priority",
    type: "select",
    placeholder: "Select priority",
    options: [
      { value: "low", label: "Low" },
      { value: "medium", label: "Medium" },
      { value: "high", label: "High" },
      { value: "urgent", label: "Urgent" },
    ],
  },
];
