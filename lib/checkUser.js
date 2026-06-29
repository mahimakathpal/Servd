import { currentUser, auth } from "@clerk/nextjs/server";

const STRAPI_URL =
  process.env.NEXT_PUBLIC_STRAPI_URL || "http://localhost:1337";
const STRAPI_API_TOKEN = process.env.STRAPI_API_TOKEN;

export const checkUser = async () => {
  const user = await currentUser();

  if (!user) {
    console.log("No User Found");
    return null;
  }

  if (!STRAPI_API_TOKEN) {
    console.error("STRAPI_API_TOKEN is not defined");
    return null;
  }
  const {has} = await auth();
  const subscriptionTier = has({plan:"pro"}) ? "pro" : "free";
  try {
    const exsistingUserResponse = await fetch(
      `${STRAPI_URL}/api/users?filters[clerkId][$eq]=${user.id}`,
      {
        headers: {
          Authorization: `Bearer ${STRAPI_API_TOKEN}`,
        },
        cache: "no-store",
      },
    );
    if (!exsistingUserResponse.ok) {
      const errorText = await exsistingUserResponse.text();
      console.error("Strapi error response:", errorText);
      return null;
    }

    const existingUserResponse  = await exsistingUserResponse.json();
    if (existingUserResponse .length > 0) {
      const exsistingUser = existingUserResponse [0];
      if (exsistingUser.subscriptionTier !== subscriptionTier) {
        await fetch(`${STRAPI_URL}/api/users/${exsistingUser.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${STRAPI_API_TOKEN}`,
          },
          body: JSON.stringify({
            subscriptionTier: subscriptionTier,
          }),
        });
      }
      return { ...exsistingUser, subscriptionTier };
    }

const rolesResponse = await fetch(
  `${STRAPI_URL}/api/users-permissions/roles`,
  {
    headers: {
      Authorization: `Bearer ${STRAPI_API_TOKEN}`,
    },
  },
);

    const rolesData = await rolesResponse.json();
    const authenticatedRole = rolesData.roles.find(
      (role) => role.type === "authenticated",
    );

    if (!authenticatedRole) {
      console.error("Authenticated role not found in Strapi");
      return null;
    }

    const userData = {
      username:
        user.username || user.emailAddresses[0].emailAddress.split("@")[0],
      email: user.emailAddresses[0].emailAddress,
      password: `clerk_managed_${user.id}_${Date.now()}`,
      confirmed: true,
      blocked: false,
      role: authenticatedRole.id,
      clerkId: user.id,
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      imageUrl: user.imageUrl || "",
      subscriptionTier,
    };

    const newUserResponse = await fetch(`${STRAPI_URL}/api/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${STRAPI_API_TOKEN}`,
      },
      body: JSON.stringify(userData),
    });

    if (!newUserResponse.ok) {
      const errorText = await newUserResponse.text();
      console.error("Error creating user:", errorText);
      return null;
    }

    const newUser = await newUserResponse.json();
    return newUser;
  } catch (error) {
    console.error("Error checking user:", error);
  }
};
